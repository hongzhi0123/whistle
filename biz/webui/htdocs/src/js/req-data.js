require('../css/req-data.css');
require('react-virtualized/styles.css');

var RV = require('react-virtualized/dist/umd/react-virtualized');
var React = require('react');
var $ = require('jquery');
var QRCodeDialog = require('./qrcode-dialog');
var util = require('./util');
var settings = require('./columns');
var FilterInput = require('./filter-input');
var ContextMenu = require('./context-menu');
var events = require('./events');
var iframes = require('./iframes');
var dataCenter = require('./data-center');
var storage = require('./storage');
var message = require('./message');
var Icon = require('./icon');
var BackToBottomBtn = require('./back-to-bottom-btn');

var TREE_ROW_HEIGHT = 24;
var ROW_STYLE = { outline: 'none' };
var columnState = {};
var columnKeys = {};
var CMD_RE = /^:dump\s+(\d{1,15})\s*$/;
var BODY_FILTER = /(^\s*|\s+)(content|c|b|body):/i;
var MAX_LEN = 64;
var HINTS = [
  '<keyword or regex for URL>',
  'd:<keyword or regex for domain>',
  'm:<keyword or regex for HTTP method>',
  's:<keyword or regex for HTTP status code>',
  'h:<keyword or regex for request or response headers>',
  'b:<keyword or regex for request or response body>'
];
var contextMenuList = [
  {
    name: 'Open',
    list: [
      { name: 'New Tab' },
      { name: 'QR Code' },
      { name: 'Overview' },
      { name: 'Inspectors' },
      { name: 'Timeline' },
      { name: 'Composer' },
      { name: 'Preview' },
      { name: 'Source' },
      { name: 'Tree View', action: 'toggleView' }
    ]
  },
  {
    name: 'Copy',
    shiftToEdit: true,
    list: [
      { name: 'Cell Text' },
      { name: 'Host' },
      { name: 'Path' },
      { name: 'URL' },
      { name: 'Full URL' },
      { name: 'As cURL' },
      { name: 'Client IP' },
      { name: 'Server IP' },
      { name: 'Cookie' }
    ]
  },
  {
    name: 'Remove',
    list: [
      { name: 'All' },
      { name: 'One' },
      { name: 'Others' },
      { name: 'Selected' },
      { name: 'Unselected' },
      { name: 'Unmarked' },
      { name: 'All Matching Hosts', action: 'removeAllSuchHost' },
      { name: 'All Matching URLs', action: 'removeAllSuchURL' }
    ]
  },
  {
    name: 'Settings',
    list: [
      { name: 'Edit Settings' },
      { name: 'Exclude All Matching Hosts', action: 'excludeHost' },
      { name: 'Exclude All Matching URLs', action: 'excludeUrl' }
    ]
  },
  {
    name: 'Actions',
    list: [
      { name: 'Abort' },
      { name: 'Replay' },
      { name: 'Replay Times', action: 'replayTimes' },
      { name: 'Edit Request' },
      { name: 'Mark' },
      { name: 'Unmark' }
    ]
  },
  {
    name: 'Tree',
    list: [
      { name: 'Expand' },
      { name: 'Collapse' },
      { name: 'Expand All' },
      { name: 'Collapse All' },
      { name: 'List View', action: 'toggleView' }
    ]
  },
  { name: 'Mock' },
  {
    name: 'Service',
    hide: true,
    list: [
      { name: 'Create API Test',  action: 'createApiTest' },
      { name: 'Copy As Script',  action: 'copyAsScript' },
      { name: 'Share Via URL', action: 'Export' }
    ]
  },
  { name: 'Save' },
  { name: 'Import' },
  { name: 'Export' },
  {
    name: 'Others',
    action: 'Plugins',
    list: []
  },
  { name: 'Help', sep: true }
];

var getCellText = function (target) {
  return ((target.attr('data-custom') ? target.attr('title') : target.text()) || '').trim();
};

var getFocusItemList = function (curItem) {
  if (!curItem || curItem.selected) {
    return;
  }
  return [curItem];
};

function Spinner(_ref) {
  var order = _ref.order;
  var desc = order == 'desc';
  if (!desc && order != 'asc') {
    order = null;
  }
  order = order ? ' spinner-' + order : '';
  return (
    <div className="w-spinner">
      <Icon name="triangle-top" className={order} />
      <Icon name="triangle-bottom" className={order} />
    </div>
  );
}

function getColStyle(col, style) {
  style = style ? $.extend({}, style) : {};
  style[col.minWidth ? 'minWidth' : 'width'] = settings.getWidth(col);
  return style;
}

function getRuleStyle(data) {
  var rules = data.rules;
  if (!rules) {
    return '';
  }
  var rule = rules.rule;
  if (rule && (rule.isLoc || rule.isSpec)) {
    return ' w-has-local';
  }
  return data[dataCenter.HAS_RULES_KEY] ? ' w-has-rules' : '';
}

function getClassName(data) {
  return (
    getStatusClass(data) +
    ' w-req-data-item' +
    (data.isHttps ? ' w-tunnel' : '') +
    getRuleStyle(data) +
    (data.selected ? ' w-selected' : '') +
    (data.isPR ? ' w-pr' : '')
  );
}

function isVisible(item) {
  return !item.hide;
}

function isVisibleInTree(item) {
  var parent = item.parent;
  return !parent || (parent.expand && parent.pExpand);
}

function getStatusClass(data) {
  var type = '';
  var headers = data.res.headers;
  switch (util.getContentType(headers)) {
  case 'JS':
    type = 'warning';
    break;
  case 'CSS':
    type = 'info';
    break;
  case 'HTML':
    type = 'success';
    break;
  case 'IMG':
    type = 'active';
    break;
  case 'JSON':
    type = '_json';
    break;
  case 'XML':
    type = '_xml';
    break;
  }

  var statusCode = data.res && data.res.statusCode;
  if (data.reqError || data.resError || (data.customData && data.customData.error)) {
    type += ' danger w-error-status';
  } else if (statusCode == 403) {
    type += ' w-forbidden';
  } else if (statusCode && (!/^\d+$/.test(statusCode) || statusCode >= 400)) {
    type += ' w-error-status';
  }

  if (data.mark) {
    type += ' w-mark';
  }

  return type;
}

function getType(className) {
  if (className.indexOf('w-error-status') !== -1) {
    return 'ERROR';
  }
  if (className.indexOf('warning') !== -1) {
    return 'JS';
  }
  if (className.indexOf('info') !== -1) {
    return 'CSS';
  }
  if (className.indexOf('success') !== -1) {
    return 'HTML';
  }
  if (className.indexOf('active') !== -1) {
    return 'IMG';
  }
  if (className.indexOf('_json') !== -1) {
    return 'JSON';
  }
  if (className.indexOf('_xml') !== -1) {
    return 'XML';
  }
  return '';
}

var END_RE = /:\/(.+)\/([miud]{0,4})$/;

function getValue(item, key) {
  var index = key.indexOf(':/');
  var hasRegex;
  var regex;
  var decode;
  if (index !== -1 && END_RE.test(key)) {
    var pattern = RegExp.$1;
    var flags = RegExp.$2 || '';
    hasRegex = true;
    if (flags.indexOf('d') !== -1) {
      decode = true;
      flags = flags.split('d').join('');
    }
    try {
      regex = new RegExp(pattern, flags);
    } catch (e) {}
    key = key.substring(0, index);
  }
  var value;
  if (key === 'req.body') {
    value = util.isText(item.req.headers) ? util.getBody(item.req, true) : '';
  } else if (key === 'res.body') {
    value = util.isText(item.res.headers) ? util.getBody(item.res) : '';
  } else {
    value = util.getValue(item, key);
  }
  if (!value || !hasRegex) {
    return value;
  }
  if (!regex || !regex.test(value)) {
    return '';
  }
  value = RegExp.$1;
  if (value && decode) {
    try {
      value = decodeURIComponent(value);
    } catch (e) {}
  }
  return value;
}

function getIcon(data, className) {
  if (className.indexOf('danger') !== -1) {
    return <Icon name="remove-circle" className="icon-leaf" />;
  }
  if (className.indexOf('w-forbidden') !== -1) {
    return <Icon name="ban-circle" className="icon-leaf" />;
  }
  if (data && !data.endTime && !data.lost) {
    return <Icon name="hourglass" className="icon-leaf" />;
  }
  var type = getType(className);
  var status = data.res && data.res.statusCode;
  if (type !== 'ERROR' && status != 101) {
    status = null;
  }
  return status || type ? <span className="w-type-icon">{status || type }</span> : <Icon name="file" />;
}

function removeHighlight(elem) {
  elem.removeClass('highlight');
}

var Row = React.memo(function Row(p) {
  var order = p.order;
  var notQuery = p.notQuery;
  var draggable = p.draggable;
  var columnList = p.columnList;
  var item = p.item;
  var style = item.style;

  return (
    <table className="table w-req-table" key={p.key} style={p.style} data-id={item.id}>
      <tbody className="w-hover-body">
        <tr
          tabIndex="-1"
          draggable={draggable}
          data-id={item.id}
          className={getClassName(item) + (item.highlight ? ' w-highlight' : '')}
          style={ROW_STYLE}
        >
          <th className="order" scope="row" style={style}>
            {order}
            {item.importedData ? <Icon name="import" /> : null}
            {item.fc && !item.importedData ? <Icon name="send" /> : null}
          </th>
          {columnList.map(function (col) {
            var name = col.name;
            var value;
            var url;
            var isCustom;
            if (name === 'custom1') {
              var key1 = dataCenter.custom1Key;
              if (util.notEStr(key1)) {
                isCustom = true;
                item.custom1 = getValue(item, key1);
              }
            } else if (name === 'custom2') {
              var key2 = dataCenter.custom2Key;
              if (util.notEStr(key2)) {
                isCustom = true;
                item.custom2 = getValue(item, key2);
              }
            } else if (name === 'path') {
              value = item.shortPath;
              url = item.url;
            }
            value = value || util.getCellValue(item, col);
            if (value && notQuery && name === 'path') {
              var index = value.indexOf('?');
              if (index !== -1) {
                value = value.substring(0, index);
              }
            }
            var colStyle = getColStyle(col, style);
            var icon = col.iconKey && util.getProperty(item, col.iconKey);
            var iconElem = typeof col.getIcon === 'function' ? col.getIcon(item) : undefined;

            return (
              <td
                key={name}
                className={col.className}
                style={colStyle}
                data-custom={isCustom ? 1 : null}
                title={col.showTitle ? (url || value) : undefined}
              >
                {iconElem}
                {icon ? <img className="w-cell-img" src={icon} /> : null}
                {isCustom && value && value.length > 1690 ? value.substring(0, 1680) + '...' : value}
              </td>
            );
          })}
        </tr>
      </tbody>
    </table>
  );
});

function ReqData(props) {
  // State
  var _React$useState = React.useState(function () {
    return {
      draggable: true,
      columns: settings.getSelectedColumns(),
      sessionsName: '',
      filterText: '',
      filterType: null,
      record: null
    };
  }), state = _React$useState[0], setState = _React$useState[1];

  // DOM refs
  var filterInputRef = React.useRef(null);
  var containerDomRef = React.useRef(null);
  var listRef = React.useRef(null);
  var backBtnRef = React.useRef(null);
  var qrcodeDialogRef = React.useRef(null);
  var contextMenuRef = React.useRef(null);
  var headContextMenuRef = React.useRef(null);
  var saveSessionsModalRef = React.useRef(null);
  var sessionsNameInputRef = React.useRef(null);

  // Mutable instance refs
  var draggerRef = React.useRef(null);
  var containerRef = React.useRef(null);
  var $contentRef = React.useRef(null);
  var isShownBtnRef = React.useRef(false);
  var visibleListRef = React.useRef(null);
  var startIndexRef = React.useRef(null);
  var endIndexRef = React.useRef(null);
  var currentFocusItemRef = React.useRef(null);
  var curHeadColRef = React.useRef(null);
  var treeTargetRef = React.useRef(null);
  var isTreeLeafNodeRef = React.useRef(false);
  var sessionsListRef = React.useRef(null);
  var pendingSaveRef = React.useRef(false);
  var curComposerReqIdRef = React.useRef(null);
  var delayCtxTimerRef = React.useRef(null);
  var scrollTimerRef = React.useRef(null);
  var networkStateChangeTimerRef = React.useRef(null);
  var willResortRef = React.useRef(true);
  var hideBackBtnFnRef = React.useRef(null);

  // Initialize dragger lazily
  if (!draggerRef.current) {
    var dragger = settings.getDragger();
    dragger.onDrop = dragger.onDrop.bind({
      onColumnsResort: function () {
        setState(function (s) { return Object.assign({}, s, { columns: settings.getSelectedColumns() }); });
      }
    });
    draggerRef.current = dragger;
  }

  var getActivedList = function (item) {
    var modal = props.modal;
    return getFocusItemList(item) || (modal && modal.getSelectedList());
  };

  var getSelectedRows = function (item) {
    var active = props.modal.getActive();
    if (!active || item === active) {
      return;
    }
    return [active, item];
  };

  var clearSelection = function () {
    props.modal.clearSelection();
  };

  var setSelected = function (item, unselect) {
    if (item.selected) {
      $contentRef.current.find('tr[data-id=' + item.id + ']').addClass('w-selected');
    } else if (unselect) {
      $contentRef.current.find('tr[data-id=' + item.id + ']').removeClass('w-selected');
    }
  };

  var onClick = function (e, item, hm) {
    if (!item) {
      return;
    }
    var modal = props.modal;
    var rows;
    var allowMultiSelect = e.ctrlKey || e.metaKey;
    if (hm) {
      clearSelection();
      $contentRef.current.find('tr.w-selected').removeClass('w-selected');
      item.selected = true;
      setSelected(item);
    } else if (e.shiftKey && (rows = getSelectedRows(item))) {
      $contentRef.current.find('tr.w-selected').removeClass('w-selected');
      modal.setSelectedList(rows[0], rows[1], setSelected);
    } else {
      if (!allowMultiSelect) {
        $contentRef.current.find('tr.w-selected').removeClass('w-selected');
        clearSelection();
      }
      item.selected = !allowMultiSelect || !item.selected;
      setSelected(item, true);
    }

    modal.clearActive();
    item.active = item.selected;
    hm && scrollToRow(item);
    events.trigger('networkStateChange');
    events.trigger('selectedSessionChange', item);
  };

  var getFilterList = function () {
    var s = dataCenter.getFilterText();
    if (s.disabledExcludeText) {
      return [];
    }
    return s.excludeText.trim().split(/\s+/g);
  };

  var updateFilter = function (str) {
    var s = dataCenter.getFilterText();
    s.excludeText = str;
    s.disabledExcludeText = false;
    dataCenter.setFilterText(s);
    events.trigger('filterChanged');
  };

  var getActiveList = function (curItem) {
    if (!curItem.selected) {
      return [curItem];
    }
    return props.modal.getSelectedList();
  };

  var removeAllSuchHost = function (item, justRemove) {
    var hostList = [];
    var list = getActiveList(item);
    list.forEach(function (item) {
      var host = item.isHttps ? item.path : item.hostname;
      if (hostList.indexOf(host) === -1) {
        hostList.push(host);
      }
    });
    props.modal.removeByHostList(hostList);
    if (!justRemove) {
      var filterList = getFilterList();
      hostList.forEach(function (host) {
        host = 'H:' + host;
        if (filterList.indexOf(host) === -1) {
          filterList.unshift(host);
        }
      });
      updateFilter(filterList.join('\n'));
      events.trigger('shakeSettings');
    }
    events.trigger('updateGlobal');
  };

  var removeTreeNode = function (treeId, others) {
    if (props.modal.removeTreeNode(treeId, others)) {
      events.trigger('updateGlobal');
    }
  };

  var removeAllSuchURL = function (item, justRemove) {
    var urlList = [];
    var list = getActiveList(item);
    list.forEach(function (item) {
      var url = item.isHttps
        ? item.path
        : item.url.replace(/\?.*$/, '').substring(0, 1024);
      if (urlList.indexOf(url) === -1) {
        urlList.push(url);
      }
    });
    props.modal.removeByUrlList(urlList);
    if (!justRemove) {
      var filterList = getFilterList();
      urlList.forEach(function (url) {
        if (filterList.indexOf(url) === -1) {
          filterList.unshift(url);
        }
      });
      updateFilter(filterList.join('\n'));
      events.trigger('shakeSettings');
    }
    events.trigger('updateGlobal');
  };

  var triggerActiveItem = function (item) {
    onClick('', item, true);
    events.trigger('networkStateChange');
  };

  var onClickHeadMenu = function (action) {
    var col = curHeadColRef.current;
    if (col) {
      settings.setWidth(col.name, action);
      setState(function (s) { return Object.assign({}, s, { columns: settings.getSelectedColumns() }); });
    }
  };

  var showViewInspectorsBtn = function (visible) {
    var composerReqId = curComposerReqIdRef.current;
    if (composerReqId && composerReqId.visible !== visible) {
      events.trigger('showViewInspectorsBtn', visible);
      composerReqId.visible = visible;
    }
  };

  var getVisibleList = function () {
    var modal = props.modal;
    return modal.isTreeView
      ? modal.getTree().list.filter(isVisibleInTree)
      : modal.getList().filter(isVisible);
  };

  var getTreeNode = function (e) {
    var modal = props.modal;
    if (typeof e === 'string') {
      return modal.getTreeNode(e);
    }
    var elem = $(e.target).closest('.w-req-data-item');
    return modal.getTreeNode(elem.attr('data-tree'));
  };

  var toggleNode = function (e) {
    var node = getTreeNode(e);
    if (node) {
      if (node.expand) {
        util.collapse(node);
      } else {
        util.expand(node);
      }
      setState(function (s) { return Object.assign({}, s); });
    }
  };

  var expandAll = function (e) {
    if (!e) {
      var root = props.modal.getTree();
      root.children.forEach(util.expandAll);
      return setState(function (s) { return Object.assign({}, s); });
    }
    var node = getTreeNode(e);
    if (node) {
      util.expandAll(node);
      setState(function (s) { return Object.assign({}, s); });
    }
  };

  var collapseAll = function (e) {
    if (!e) {
      var root = props.modal.getTree();
      root.children.forEach(util.collapseAll);
      return setState(function (s) { return Object.assign({}, s); });
    }
    var node = getTreeNode(e);
    if (node) {
      util.collapseAll(node);
      setState(function (s) { return Object.assign({}, s); });
    }
  };

  var scrollToRow = function (target, count) {
    if (target && (target.id || (target.data && target.data.id))) {
      var index = getVisibleList().indexOf(target);
      if (index === -1) {
        return;
      }
      target = index + (count > 0 ? count : 0);
    }
    try {
      listRef.current.scrollToRow(target);
    } catch (e) {}
    containerRef.current && containerRef.current.focus();
  };

  var updateList = function () {
    listRef.current && listRef.current.forceUpdateGrid();
    events.trigger('checkAtBottom');
  };

  var autoRefresh = function () {
    if (containerRef.current) {
      containerRef.current.find('.ReactVirtualized__Grid:first')[0].scrollTop = 100000000;
    }
    if (hideBackBtnFnRef.current) {
      hideBackBtnFnRef.current();
    }
  };

  var onClickContextMenu = function (action, e, parentAction, name) {
    var item = currentFocusItemRef.current;
    var modal = props.modal;
    var treeId = treeTargetRef.current;
    var curUrl = (item && item.url) || (treeId && treeId + '/');
    currentFocusItemRef.current = null;
    switch (parentAction || action) {
    case 'New Tab':
      curUrl && window.open(curUrl);
      break;
    case 'QR Code':
      qrcodeDialogRef.current.show(curUrl);
      break;
    case 'Preview':
      util.openPreview(item);
      break;
    case 'Source':
      util.openEditor(JSON.stringify(item, null, '  '));
      break;
    case 'toggleView':
      events.trigger('switchTreeView');
      break;
    case 'Overview':
      triggerActiveItem(item);
      events.trigger('showOverview');
      break;
    case 'Inspectors':
      triggerActiveItem(item);
      events.trigger('showInspectors');
      break;
    case 'Timeline':
      triggerActiveItem(item);
      events.trigger('showTimeline');
      break;
    case 'Composer':
    case 'Edit Request':
      events.trigger('composer', item);
      break;
    case 'Mark':
    case 'Unmark':
      var list = getActivedList(item);
      if (list) {
        var isMark = action === 'Mark';
        list.forEach(function (item) {
          item.mark = isMark;
        });
      }
      setState(function (s) { return Object.assign({}, s); });
      break;
    case 'Replay':
      events.trigger('replaySessions', [item, e.shiftKey]);
      break;
    case 'replayTimes':
      events.trigger('replaySessions', [item, true]);
      break;
    case 'Export':
      if (treeTargetRef.current && !isTreeLeafNodeRef.current) {
        events.trigger('exportSessions', [
          modal.getListByPath(treeTargetRef.current)
        ]);
      } else {
        events.trigger('exportSessions', item);
      }
      break;
    case 'createApiTest':
      return util.showService('createApiTest');
    case 'copyAsScript':
      return util.showService('copyAsScript');
    case 'Save':
      events.trigger('saveSessions', [item]);
      break;
    case 'Abort':
      events.trigger('abortRequest', item);
      break;
    case 'Import':
      events.trigger('showImportDialog');
      break;
    case 'Edit Settings':
      events.trigger('filterSessions', e);
      break;
    case 'removeAllSuchHost':
      curUrl && removeAllSuchHost(item, true);
      break;
    case 'removeAllSuchURL':
      curUrl && removeAllSuchURL(item || curUrl, true);
      break;
    case 'excludeHost':
      curUrl && removeAllSuchHost(item);
      break;
    case 'excludeUrl':
      curUrl && removeAllSuchURL(item || curUrl);
      break;
    case 'One':
      if (treeId) {
        removeTreeNode(treeId);
      } else {
        events.trigger('removeIt', item);
      }
      break;
    case 'All':
      events.trigger('clearAll');
      break;
    case 'Others':
      if (treeId) {
        removeTreeNode(treeId, true);
      } else {
        events.trigger('removeOthers', item);
      }
      break;
    case 'Selected':
      events.trigger('removeSelected');
      break;
    case 'Unselected':
      events.trigger('removeUnselected');
      break;
    case 'Unmarked':
      events.trigger('removeUnmarked');
      break;
    case 'Help':
      window.open(util.getDocUrl('gui/network.html'));
      break;
    case 'Plugins':
      iframes.fork(action, {
        port: dataCenter.getPort(),
        type: 'network',
        name: name,
        activeItem: item,
        activeList: modal.getTreeLeafs(treeId),
        selectedList: props.modal.getSelectedList()
      });
      break;
    case 'Expand':
    case 'Collapse':
      toggleNode(treeId);
      break;
    case 'Expand All':
      expandAll(treeId);
      break;
    case 'Collapse All':
      collapseAll(treeId);
      break;
    case 'Mock':
      events.trigger('showMockDialog', {item: item});
      break;
    }
  };

  var onHeadCtxMenu = function (e) {
    e.preventDefault();
    var name = $(e.target).closest('th').attr('data-name');
    var col = settings.getColumn(name);
    var menus = col && col.menus;
    if (!menus) {
      return;
    }
    curHeadColRef.current = col;
    var data = util.getMenuPosition(e, 130, 310);
    data.list = menus;
    data.radio = true;
    data.className = 'w-ctx-radio-list';
    headContextMenuRef.current.show(data);
  };

  var onContextMenu = function (e) {
    var target = $(e.target);
    var nodeName =  target.prop('nodeName');
    var el = target.closest('.w-req-data-item');
    e.preventDefault();
    if (!el.length) {
      el = target.closest('.w-req-table');
    }
    var modal = props.modal;
    var dataId = el.attr('data-id');
    clearTimeout(delayCtxTimerRef.current);
    if (!modal.isTreeView && !dataId) {
      var con = containerRef.current.find('.ReactVirtualized__Grid:first');
      if (con.length && document.elementFromPoint && con[0].offsetHeight < con[0].scrollHeight) {
        var pageX = e.pageX;
        var pageY = e.pageY;
        delayCtxTimerRef.current = setTimeout(function () {
          target = $(document.elementFromPoint(pageX, pageY)).closest('.w-req-data-item')[0];
          target && onContextMenu({
            target: target,
            pageX: pageX,
            pageY: pageY,
            preventDefault: util.noop
          });
        }, 300);
        return;
      }
    }
    var treeId = el.attr('data-tree');
    var item = modal.getItem(dataId);
    var disabled = !item;
    var cellText = item && (nodeName === 'TD' || nodeName === 'TH') && getCellText(target);
    var treeNodeData = modal.isTreeView && modal.getTreeNode(treeId);
    treeTargetRef.current = null;
    currentFocusItemRef.current = item;
    var clickBlank = disabled && !treeNodeData;
    var list0 = contextMenuList[0].list;
    list0[4].disabled = clickBlank || !/^https?:\/\//.test(treeId || item.url);
    if (disabled || clickBlank) {
      list0[6].disabled = true;
    } else {
      var type = util.getContentType(item.res.headers);
      list0[6].disabled =
        !item.res.base64 || (type !== 'HTML' && type !== 'IMG');
    }
    list0[0].disabled = clickBlank;
    list0[1].disabled = clickBlank;
    list0[2].disabled = disabled;
    list0[3].disabled = disabled;
    list0[4].disabled = disabled;
    list0[5].disabled = disabled;
    list0[7].disabled = disabled;
    if (modal.isTreeView) {
      list0[8].name = 'List View';
    } else {
      list0[8].name = 'Tree View';
    }
    contextMenuList[1].disabled = disabled && !treeId;
    var treeUrl = treeId ? treeId + '/' : '';
    var isTreeNode = disabled && !treeUrl;
    contextMenuList[1].list.forEach(function (menu) {
      menu.disabled = disabled;
      switch (menu.name) {
      case 'Cell Text':
        menu.copyText = cellText;
        menu.disabled = disabled || !cellText;
        break;
      case 'URL':
        menu.copyText = util.getUrl(
          (item && item.url.replace(/[?#].*$/, '')) || treeUrl
        );
        menu.disabled = isTreeNode;
        break;
      case 'Host':
        menu.copyText =
            (item && (item.isHttps ? item.path : item.hostname)) ||
            util.getHost(treeUrl);
        menu.disabled = isTreeNode;
        break;
      case 'Path':
        menu.copyText = (item && item.path) || util.getPath(treeUrl);
        menu.disabled = isTreeNode;
        break;
      case 'Full URL':
        menu.copyText = util.getUrl((item && item.url) || treeUrl);
        menu.disabled = isTreeNode;
        break;
      case 'As cURL':
        menu.copyText = util.asCURL(item);
        break;
      case 'Client IP':
        menu.copyText = item && item.clientIp;
        break;
      case 'Server IP':
        var serverIp = item && util.getServerIp(item);
        menu.disabled = !serverIp;
        menu.copyText = serverIp;
        break;
      case 'Cookie':
        var cookie = item && item.req.headers.cookie;
        menu.disabled = !cookie;
        menu.copyText = cookie;
        break;
      }
    });

    var list2 = contextMenuList[2].list;
    contextMenuList[2].disabled = disabled;
    for (var i = 0; i < 4; i++) {
      list2[i].disabled = disabled;
    }
    if (!disabled) {
      list2[0].disabled = !item.requestTime || !item.req.base64;
      list2[1].disabled = !item.endTime || !item.res.base64;
      list2[2].disabled = !item.requestTime;
      list2[3].disabled = !item.endTime;
    }

    var selectedList = modal.getSelectedList();
    var selectedCount = selectedList.length;
    var hasData = modal.list.length;
    var removeItem = contextMenuList[2].list;
    contextMenuList[2].disabled = !hasData;
    removeItem[0].disabled = !hasData;
    removeItem[1].disabled = clickBlank;
    removeItem[2].disabled = disabled || selectedCount === hasData;
    removeItem[3].disabled = !selectedCount;
    removeItem[4].disabled = selectedCount === hasData;
    removeItem[5].disabled = !modal.hasUnmarked();
    removeItem[6].disabled = clickBlank;
    removeItem[7].disabled = clickBlank;

    var filterItem = contextMenuList[3].list;
    filterItem[1].disabled = clickBlank;
    filterItem[2].disabled = clickBlank;

    var actionItem = contextMenuList[4].list;
    contextMenuList[4].disabled = disabled;
    if (item) {
      actionItem[3].disabled = false;
      if (item.selected) {
        actionItem[4].disabled = true;
        actionItem[5].disabled = true;
        selectedList.forEach(function (selectedItem) {
          if (selectedItem.mark) {
            actionItem[5].disabled = false;
          } else {
            actionItem[4].disabled = false;
          }
        });
      } else {
        var unmark = !item.mark;
        actionItem[4].disabled = !unmark;
        actionItem[5].disabled = unmark;
      }
      if (item.selected) {
        var len = selectedList.length;
        actionItem[0].disabled = !selectedList.filter(util.canAbort).length;
        actionItem[1].disabled = !len;
        actionItem[2].disabled = !len || len > 1;
      } else {
        actionItem[0].disabled = !util.canAbort(item);
        actionItem[1].disabled = false;
        actionItem[2].disabled = false;
      }
    } else {
      actionItem[0].disabled = true;
      actionItem[1].disabled = true;
      actionItem[2].disabled = true;
      actionItem[3].disabled = true;
      actionItem[4].disabled = true;
    }
    var treeItem = contextMenuList[5];
    var treeList = treeItem.list;
    treeItem.hide = !modal.isTreeView;
    treeItem.disabled = !treeNodeData && !hasData;
    if (treeNodeData) {
      var isLeaf = treeNodeData.data;
      var expand = treeNodeData.expand;

      treeTargetRef.current = treeId;
      isTreeLeafNodeRef.current = isLeaf;
      treeList[0].disabled = expand || isLeaf;
      treeList[1].disabled = !expand || isLeaf;
      treeList[2].disabled = isLeaf;
      treeList[3].disabled = isLeaf;
      var count = (treeNodeData.parent || modal.root).children.length;
      removeItem[2].disabled = count <= 1;
    } else if (modal.isTreeView) {
      treeList[0].disabled = true;
      treeList[1].disabled = true;
      treeList[2].disabled = !hasData;
      treeList[3].disabled = !hasData;
    }
    var mockItem = contextMenuList[6];
    var serviceItem = contextMenuList[7];
    var pluginItem = contextMenuList[11];
    serviceItem.list.forEach(function (menu, i) {
      menu.disabled = disabled && (i < serviceItem.list.length - 1 || !treeNodeData);
    });
    mockItem.disabled = disabled;
    mockItem.hide = dataCenter.hideMockMenu;
    contextMenuList[10].disabled = clickBlank && !selectedCount;
    contextMenuList[8].disabled = clickBlank && !selectedCount;
    serviceItem.disabled = clickBlank;
    serviceItem.hide = !dataCenter.whistleId;
    util.addPluginMenus(
      pluginItem,
      dataCenter.getNetworkMenus(),
      (treeItem.hide ? 9 : 10) + (serviceItem.hide ? 0 : 1) - (mockItem.hide ? 1 : 0),
      disabled,
      treeId,
      item && item.url
    );
    var height = (treeItem.hide ? 370 : 400) - (serviceItem.hide ? 30 : 0) - (pluginItem.hide ? 30 : 0) - (mockItem.hide ? 30 : 0);
    pluginItem.maxHeight = height;
    var data = util.getMenuPosition(e, 110, height);
    data.list = contextMenuList;
    data.className = data.marginRight < 360 ? 'w-ctx-menu-left' : '';
    contextMenuRef.current.show(data);
  };

  var onFilterChange = function (keyword) {
    var filterBody = BODY_FILTER.test(keyword);
    clearTimeout(networkStateChangeTimerRef.current);
    !filterBody && props.modal.search(keyword);
    networkStateChangeTimerRef.current = setTimeout(function () {
      filterBody && props.modal.search(keyword);
      setState(function (s) { return Object.assign({}, s, { filterText: keyword }); });
      setTimeout(updateList, 0);
      events.trigger('networkStateChange');
    }, 600);
  };

  var onFilterTypeChange = function (type) {
    var baseDom = containerRef.current;
    var atBottom;
    if (baseDom) {
      baseDom = baseDom.find('.ReactVirtualized__Grid:first');
      var body = baseDom.find('.ReactVirtualized__Grid__innerScrollContainer')[0];
      if (body) {
        var height = baseDom[0].offsetHeight + 5;
        var ctnHeight = body.offsetHeight;
        atBottom = ctnHeight <= height || baseDom[0].scrollTop + height >= ctnHeight;
      } else {
        atBottom = true;
      }
    }
    props.modal.setFilterType(type);
    setState(function (s) { return Object.assign({}, s, { filterType: type }); });
    setTimeout(function () {
      updateList();
      if (atBottom) {
        autoRefresh();
        scrollTimerRef.current = setTimeout(autoRefresh, 30);
      } else {
        clearTimeout(scrollTimerRef.current);
      }
    }, 0);
  };

  var onFilterKeyDown = function (e) {
    if (e.keyCode !== 13 || !CMD_RE.test(e.target.value)) {
      return;
    }
    dataCenter.setDumpCount(parseInt(RegExp.$1, 10));
    props.modal.clear();
    filterInputRef.current && filterInputRef.current.clearFilterText();
  };

  var onDragStart = function (e) {
    var target = $(e.target).closest('.w-req-data-item');
    var dataId = target.attr('data-id');
    if (dataId) {
      e.dataTransfer.setData('reqDataId', dataId);
    }
  };

  var orderBy = function (e) {
    var target = willResortRef.current && $(e.target).closest('th')[0];
    if (!target) {
      return;
    }
    var name = target.className;
    var order;
    if (name == 'order') {
      columnState = {};
      columnKeys = {};
    } else {
      order = columnState[name];
      columnKeys[name] = target.getAttribute('data-key');
      if (order == 'desc') {
        columnState[name] = 'asc';
      } else if (order == 'asc') {
        columnState[name] = null;
      } else {
        columnState[name] = 'desc';
      }
    }

    var sortColumns = [];
    Object.keys(columnState).forEach(function (name) {
      if ((order = columnState[name])) {
        sortColumns.push({
          name: name,
          order: order,
          key: columnKeys[name]
        });
      }
    });
    props.modal.setSortColumns(sortColumns);
    setState(function (s) { return Object.assign({}, s); });
  };

  var onColumnsResort = function () {
    setState(function (s) { return Object.assign({}, s, { columns: settings.getSelectedColumns() }); });
  };

  var onMouseDown = function (e) {
    willResortRef.current = e.target.className !== 'w-header-drag-block';
  };

  var onReplay = function (e) {
    if (!e.metaKey && !e.ctrlKey) {
      return;
    }
    if (e.keyCode === 13) {
      if (!util.hasShortcut( e.shiftKey ? 'replaySelectedRequestsTimes' : 'replaySelectedRequests')) {
        return;
      }
      events.trigger('replaySessions', [null, e.shiftKey]);
    } else if (e.keyCode === 65) {
      if (!util.hasShortcut('abortRequest')) {
        return;
      }
      e.preventDefault();
      events.trigger('abortRequest');
    }
  };

  var renderColumn = function (col) {
    var name = col.name;
    var style = getColStyle(col);
    if (columnState[name]) {
      style.color = 'var(--c-link)';
    }
    var title;
    if (name === 'custom1' || name === 'custom2') {
      title = dataCenter[name];
    } else {
      title = col.title;
    }
    return (
      <th
        onMouseDown={onMouseDown}
        {...draggerRef.current}
        data-name={name}
        draggable={true}
        key={name}
        data-key={col.key}
        className={col.className}
        style={style}
      >
        {title}
        <Spinner order={columnState[name]} />
      </th>
    );
  };

  var saveSessions = function (e) {
    if (pendingSaveRef.current || (e && e.type !== 'click' && e.keyCode !== 13)) {
      return;
    }
    var list = sessionsListRef.current;
    pendingSaveRef.current = true;
    dataCenter.saveSessions(JSON.stringify({
      filename: state.sessionsName.trim(),
      sessions: list
    }), function (data, xhr) {
      pendingSaveRef.current = false;
      if (!data) {
        return util.showSystemError(xhr);
      }
      if (data.em) {
        return message.error(data.em);
      }
      $(saveSessionsModalRef.current).modal('hide');
      sessionsListRef.current = null;
      setState(function (s) { return Object.assign({}, s, { sessionsName: '' }); });
      events.trigger('shakeSavedTab');
      events.trigger('savedSessionsChanged');
      message.success('Sessions saved successfully');
    });
  };

  var preventBlur = function (e) {
    e.target.nodeName != 'INPUT' && e.preventDefault();
  };

  var renderTreeNode = function (item, options) {
    var draggable = state.draggable;
    var style = options.style;
    var leaf = item.data;
    var className = leaf ? getClassName(leaf) : '';
    var value = item.value;
    style.marginLeft = item.depth * 32;
    return (
      <tr
        key={leaf ? leaf.id : item.path}
        style={style}
        className={'w-req-data-item tree-node' + (leaf ? ' tree-leaf' : '') + (className ? ' ' + className : '')}
        data-id={leaf && leaf.id}
        data-tree={item.path}
        draggable={leaf && draggable}
        onClick={leaf ? null : toggleNode}
        title={leaf ? util.getUrl(leaf.url) : value}
        onKeyDown={function () {}}
      >
        {leaf ? (
          getIcon(leaf, className)
        ) : <Icon name={'triangle-' + (item.expand ? 'bottom' : 'right')} className="icon-fold" />}
        {value.length > 320 ? value.substring(0, 320) + '...' : value}
      </tr>
    );
  };

  var enableRecord = function () {
    events.trigger('enableRecord');
  };

  var filterSessionsName = function (e) {
    setState(function (s) { return Object.assign({}, s, { sessionsName: util.formatFilename(e.target.value) }); });
  };

  React.useEffect(function () {
    var timer;
    events.on('hashFilterChange', function () {
      setState(function (s) { return Object.assign({}, s); });
    });
    events.on('onColumnsChanged', function () {
      setState(function (s) { return Object.assign({}, s, { columns: settings.getSelectedColumns() }); });
    });
    events.on('onColumnTitleChange', function () {
      setState(function (s) { return Object.assign({}, s); });
    });
    events.on('changeRecordState', function (_, type) {
      setState(function (s) { return Object.assign({}, s, { record: type }); });
      setTimeout(updateList, 0);
    });
    events.on('selectedIndex', function (_, index) {
      var list = props.modal.getList();
      var item = list && (list[index] || list[list.length - 1]);
      item && triggerActiveItem(item);
    });
    events.on('focusNetworkFilterInput', function() {
      filterInputRef.current && filterInputRef.current.focus();
    });
    events.on('saveSessions', function (_, item) {
      var list = getActivedList(item);
      var len = list && list.length;
      if (!len) {
        return;
      }
      sessionsListRef.current = list;
      pendingSaveRef.current = false;
      $(saveSessionsModalRef.current).modal('show');
      setTimeout(function () {
        var input = sessionsNameInputRef.current;
        if (input) {
          input.focus();
          input.select();
        }
      }, 500);
    });
    events.on('replayTreeView', function (_, dataId, count) {
      var item = props.modal.getTreeNode(dataId);
      var parent = item && item.parent;
      if (!parent) {
        return;
      }
      var list = parent.children.filter(isVisibleInTree);
      item = list[list.length - 1];
      item && scrollToRow(item, count);
    });
    var update = function () {
      setState(function (s) { return Object.assign({}, s); });
    };
    var render = function () {
      timer && clearTimeout(timer);
      timer = setTimeout(update, 60);
    };
    var container = $(containerDomRef.current);
    containerRef.current = container;
    var contentEl = container.parent().find('.w-req-data-list')[0] || containerDomRef.current;
    $contentRef.current = $(contentEl);
    var clickedCount = 0;
    $contentRef.current
      .on('dblclick', 'tr', function (e) {
        if (clickedCount > 2) {
          events.trigger('toggleDetailTab');
        }
      })
      .on('click', 'tr', function (e) {
        var id = this.getAttribute('data-id');
        if (id) {
          if (dataCenter.lastSelectedDataId != id) {
            clickedCount = 0;
            dataCenter.lastSelectedDataId = id;
          }
          ++clickedCount;
          var item = props.modal.getItem(id);
          onClick(e, item);
        }
      });
    var toggleDraggable = function (e) {
      var draggable = !e.shiftKey;
      setState(function (s) {
        if (s.draggable === draggable) {
          return s;
        }
        return Object.assign({}, s, { draggable: draggable });
      });
    };
    container
      .on('keydown', function (e) {
        var modal = props.modal;
        toggleDraggable(e);
        var item;
        if (e.keyCode == 38) {
          if (e.ctrlKey || e.metaKey) {
            item = modal.start();
          } else {
            item = modal.prev();
          }
        } else if (e.keyCode == 40) {
          if (e.ctrlKey || e.metaKey) {
            item = modal.end();
          } else {
            item = modal.next();
          }
        }

        if (item) {
          onClick(e, item, true);
          e.preventDefault();
        }
      })
      .on('scroll', render)
      .on('keyup', toggleDraggable)
      .on('mouseover', toggleDraggable)
      .on('mouseleave', toggleDraggable);

    $(window).on('resize', render);
    events.on('ensureSelectedItemVisible', function () {
      var modal = props.modal;
      var selected = props.modal.getSelectedList()[0];
      if (selected && modal.isTreeView) {
        selected = modal.getTreeNode(selected.id);
      }
      if (selected) {
        scrollToRow(selected);
      }
    });
    events.on('focusNetworkList', function () {
      containerRef.current && containerRef.current.focus();
    });
    var curRemoteUrl;
    var importRemoteUrl = function () {
      var hash = location.hash.substring(1);
      var index = hash.indexOf('?');
      if (index === -1) {
        return;
      }
      var sessionsUrl = util.parseQueryString(
        hash.substring(index + 1),
        null,
        null,
        decodeURIComponent
      ).sessionsUrl;
      if (
        !/^https?:\/\/[^/]/i.test(sessionsUrl) ||
        sessionsUrl === curRemoteUrl
      ) {
        return;
      }
      curRemoteUrl = sessionsUrl.replace(/#.*$/, '');
      var url = curRemoteUrl;
      if (curRemoteUrl.indexOf('&from_5b6af7b9884e1165') === -1) {
        url += (url.indexOf('?') === -1 ? '?' : '') + '&from_5b6af7b9884e1165';
      }
      events.trigger('importSessionsFromUrl', url);
    };
    importRemoteUrl();
    $(window).on('hashchange', importRemoteUrl);
    var hideBackBtn = function() {
      if (isShownBtnRef.current) {
        isShownBtnRef.current = false;
        backBtnRef.current && backBtnRef.current.hide();
      }
    };
    hideBackBtnFnRef.current = hideBackBtn;
    isShownBtnRef.current = false;
    events.on('toggleBackToBottomBtn', function(_, show) {
      if (show) {
        if (!isShownBtnRef.current) {
          isShownBtnRef.current = true;
          backBtnRef.current && backBtnRef.current.show();
        }
      } else {
        hideBackBtn();
      }
    });
    events.on('checkViewInspectors', function(_, reqId) {
      curComposerReqIdRef.current = reqId && { reqId: reqId };
      reqId && props.modal.getItem(reqId) && showViewInspectorsBtn(true);
    });
    events.on('setActiveSession', function(_, reqId) {
      var item = props.modal.getItem(reqId);
      item && triggerActiveItem(item);
    });
  }, []);

  React.useEffect(function () {
    isShownBtnRef.current && events.trigger('checkAtBottom');
    if (storage.get('disabledHNR') === '1') {
      return;
    }
    var modal = props.modal;
    if (!modal.isTreeView || !visibleListRef.current || startIndexRef.current == null) {
      return;
    }
    var curNewIdList = dataCenter.curNewIdList;
    if (!curNewIdList || !curNewIdList.length) {
      return;
    }
    dataCenter.curNewIdList = null;
    var leafMap = {};
    var visibleMap = {};
    var list = visibleListRef.current;
    var lightList = [];
    var visibleLeafMap = {};
    var item;
    for (var i = startIndexRef.current; i <= endIndexRef.current; i++) {
      item = list[i];
      if (item) {
        if (!item.parent) {
          $.extend(leafMap, item.map);
          visibleMap[item.path] = 1;
        } else if (!item.data) {
          visibleMap[item.path] = 1;
        } else if (isVisibleInTree(item)) {
          visibleLeafMap[item.data.id] = 1;
          if (curNewIdList.indexOf(item.data.id) !== -1) {
            lightList.push(item);
          }
        }
      }
    }
    var overflow = dataCenter.overflowCount();
    if (overflow > 0) {
      var hasChanged;
      var allList = modal.list;
      var len = allList.length;
      for (i = 0; i < len; i++) {
        item = allList[i];
        if (
          item.hide ||
          (!item.active && !visibleLeafMap[item.id] && !leafMap[item.id])
        ) {
          allList.splice(i, 1);
          --overflow;
          --i;
          --len;
          hasChanged = true;
          if (overflow <= 0) {
            break;
          }
        }
      }
      if (overflow > 0) {
        len = allList.length;
        for (i = 0; i < len; i++) {
          item = allList[i];
          if (!item.active && !visibleLeafMap[item.id]) {
            allList.splice(i, 1);
            --overflow;
            --i;
            --len;
            hasChanged = true;
            if (overflow <= 0) {
              break;
            }
          }
        }
      }
      if (hasChanged) {
        modal.updateTree();
        events.trigger('updateGlobal');
      }
    }
    curNewIdList.forEach(function (id) {
      var newItem = leafMap[id];
      if (newItem) {
        var parent = newItem.parent;
        while (parent) {
          if (visibleMap[parent.path]) {
            visibleMap[parent.path] = 0;
            lightList.push(parent);
          }
          if (lightList.indexOf(newItem) === -1 && isVisibleInTree(newItem)) {
            lightList.push(newItem);
          }
          parent = parent.parent;
        }
      }
    });
    var overCount = Math.floor((lightList.length - 60) / 2);
    if (overCount > 0) {
      lightList = lightList.slice(overCount, -overCount);
    }
    lightList = lightList
      .map(function (item) {
        var elem;
        if (item.data) {
          elem = $('tr[data-id="' + item.data.id + '"]:not(.highlight)');
        } else {
          elem = $('tr[data-tree="' + item.path + '"]:not(.highlight)');
        }
        if (elem.length) {
          return elem.addClass('highlight');
        }
      })
      .filter(util.noop);
    if (lightList.length) {
      setTimeout(function () {
        lightList.forEach(removeHighlight);
      }, 800);
    }
  });

  // render
  var modal = props.modal;
  var isTreeView = modal.isTreeView;
  var list = getVisibleList();
  var hasKeyword = modal.hasKeyword();
  var draggable = state.draggable;
  var columnList = state.columns.list;
  var colStyle = state.columns.style;
  var filterText = (state.filterText || '').trim();
  var record = state.record;
  var notQuery = storage.get('urlType') === '-';
  var composerReqId = curComposerReqIdRef.current;
  var len = list.length;
  var hasChanged = !len;
  startIndexRef.current = null;
  endIndexRef.current = null;
  visibleListRef.current = list;
  hasChanged && showViewInspectorsBtn(false);

  return (
    <div className={'fill w-req-data-con v-box' + (props.hide ? ' hide' : '')}>
      <div
        className="w-req-data-ctn fill v-box"
        style={colStyle}
      >
        {record ? (
          <div className="w-record-status">
            {record === 'stop' ? 'Recording stopped' : 'Recording paused'}
            <button className="btn btn-primary" onClick={enableRecord}>
              Enable
            </button>
          </div>
        ) : null}
        <div className={'w-req-data-headers' + (isTreeView ? ' hide' : '')}>
          <table className="table">
            <thead>
              <tr onClick={orderBy} onContextMenu={onHeadCtxMenu}>
                <th className="order" data-name="order">#</th>
                {columnList.map(renderColumn)}
              </tr>
            </thead>
          </table>
        </div>
        <div
          ref={containerDomRef}
          tabIndex="0"
          onContextMenu={onContextMenu}
          onKeyDown={onReplay}
          style={{
            background:
              dataCenter.hashFilterObj || filterText || state.filterType
                ? 'var(--b-filtered)'
                : undefined
          }}
          className={
            'w-req-data-list fill' + (isTreeView ? ' w-tree-view-list' : '')
          }
          onDragStart={onDragStart}
        >
          <RV.AutoSizer>
            {function (size) {
              return (
                <RV.List
                  ref={listRef}
                  rowHeight={isTreeView ? TREE_ROW_HEIGHT : 28}
                  width={size.width}
                  height={size.height}
                  rowCount={len}
                  rowRenderer={function (options) {
                    var index = options.index;
                    var item = list[index];
                    if (composerReqId && item.id === composerReqId.reqId) {
                      hasChanged = true;
                      showViewInspectorsBtn(true);
                    }
                    if (isTreeView) {
                      if (startIndexRef.current == null) {
                        startIndexRef.current = index;
                      }
                      endIndexRef.current = index;
                      return renderTreeNode(item, options);
                    }
                    var order = hasKeyword ? index + 1 : item.order;
                    !hasChanged && index === len - 1 && showViewInspectorsBtn(false);
                    return (
                      <Row
                        style={options.style}
                        key={options.key}
                        order={order}
                        columnList={columnList}
                        draggable={draggable}
                        notQuery={notQuery}
                        item={item}
                      />
                    );
                  }}
                />
              );
            }}
          </RV.AutoSizer>
        </div>
      </div>
      <BackToBottomBtn ref={backBtnRef} hide={isTreeView} onClick={autoRefresh} />
      <FilterInput
        ref={filterInputRef}
        onKeyDown={onFilterKeyDown}
        onChange={onFilterChange}
        wStyle={colStyle}
        addonHints={HINTS}
        onFilterTypeChange={onFilterTypeChange}
        hintKey="networkHintList"
      />
      <ContextMenu onClick={onClickContextMenu} ref={contextMenuRef} />
      <ContextMenu onClick={onClickHeadMenu} ref={headContextMenuRef} />
      <QRCodeDialog ref={qrcodeDialogRef} />
      <div ref={saveSessionsModalRef} className="modal fade w-choose-filte-type">
        <div className="modal-dialog">
          <div className="modal-content">
            <div className="modal-body">
              <label className="w-choose-filte-type-label w-save-sessions-label">
                Save as:
                <input
                  ref={sessionsNameInputRef}
                  onChange={filterSessionsName}
                  onKeyDown={saveSessions}
                  placeholder="Enter filename (optional)"
                  className="form-control"
                  maxLength={MAX_LEN}
                  value={state.sessionsName || ''}
                />
              </label>
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                data-bs-dismiss="modal"
              >
                Cancel
              </button>
              <button
                type="button"
                onKeyDown={saveSessions}
                tabIndex="0"
                onMouseDown={preventBlur}
                className="btn btn-primary"
                onClick={saveSessions}
              >
                Save
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

module.exports = ReqData;
