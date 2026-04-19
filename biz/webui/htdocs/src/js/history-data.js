var React = require('react');
var $ = require('jquery');
var Divider = require('./divider');
var ContextMenu = require('./context-menu');
var events = require('./events');
var util = require('./util');
var dataCenter = require('./data-center');
var Icon = require('./icon');
var CloseBtn = require('./close-btn');

var contextMenuList = [
  { name: 'Copy URL' },
  { name: 'Copy As cURL' },
  { name: 'Replay' },
  { name: 'Replay Times' },
  { name: 'Export' },
  { name: 'Edit', icon: 'send' },
  {
    name: 'Service',
    list: [
      { name: 'Create API Test', action: 'createApiTest' },
      { name: 'Copy As Script', action: 'copyAsScript' },
      { name: 'Share Via URL', action: 'Export' }
    ]
  }
];
var RULES_KEY = /^\s*x-whistle-rule-value:/mi;
var curItem;
var curDisabled;
var curRaw;

function noData(item) {
  return !!(item && item.body == null && (item.dataHash || item.base64Hash));
}

function getRaw(item, disabled) {
  if (curItem === item && curDisabled === disabled) {
    return curRaw;
  }
  var raw = [
    item.method + ' ' + item.url + ' HTTP/' + (item.useH2 ? '2.0' : '1.1')
  ];
  if (disabled) {
    raw.push('// Loading data, please wait...');
  } else {
    item.headers && raw.push(item.headers);
    raw.push('\n', item.body || (item.base64 && util.base64Decode(item.base64))) || '';
  }
  curRaw = raw.join('\n');
  curItem = item;
  curDisabled = disabled;
  return curRaw;
}

var HistoryData = React.memo(function HistoryData(props) {
  var _React$useState = React.useState({}),
      setState = _React$useState[1];

  var listRef = React.useRef(null);
  var contextMenuRef = React.useRef(null);
  var focusItemRef = React.useRef(null);
  var propsRef = React.useRef(props);
  propsRef.current = props;

  function getItem() {
    var list = propsRef.current.data;
    for (var i = 0, len = list.length; i < len; i++) {
      var item = list[i];
      if (item.selected) {
        return item;
      }
    }
  }

  function scrollToTop() {
    if (listRef.current) {
      listRef.current.scrollTop = 0;
    }
  }

  function copyAsCURL(_, item) {
    item = item || getItem();
    if (!item) {
      return;
    }
    var headers = item.headers;
    if (typeof headers === 'string') {
      headers = RULES_KEY.test(headers) ? headers.split(/\r\n|\r|\n/).filter(function(line) {
        return !RULES_KEY.test(line);
      }).join('\r\n') : headers;
      headers = util.parseHeaders(headers);
    }
    var text = util.asCURL({
      url: item.url || '',
      req: {
        method: item.method,
        headers: headers,
        base64: item.base64 || '',
        body: item.body || ''
      }
    });
    util.copyText(text, true);
  }

  function onEdit() {
    propsRef.current.onEdit(getItem());
  }

  function onReplay() {
    propsRef.current.onReplay(getItem());
    scrollToTop();
  }

  function onReplayTimes() {
    propsRef.current.onReplay(getItem(), true);
    scrollToTop();
  }

  function handleClick(item) {
    propsRef.current.data.forEach(function(item) {
      item.selected = false;
    });
    item.selected = true;
    setState({});
  }

  function exportItem(item) {
    var headers = item.headers;
    var rules = [];
    if (typeof headers === 'string' && RULES_KEY.test(headers)) {
      headers = headers.split(/\r\n|\r|\n/).filter(function(line) {
        if (RULES_KEY.test(line)) {
          line = line.substring(line.indexOf(':') + 1).trim();
          line = util.decodeURIComponentSafe(line).trim();
          line && rules.push(line);
          return false;
        }
        return true;
      }).join('\r\n');
    }
    events.trigger('showExportDialog', ['composer', {
      type: 'setComposerData',
      useH2: item.useH2,
      rules: rules.join('\n'),
      url: item.url,
      method: item.method,
      headers: headers,
      body: item.body,
      base64: item.base64,
      isHexText: item.isHexText
    }]);
  }

  function doExport() {
    var groupList = propsRef.current.data && propsRef.current.data._groupList;
    if (!groupList) {
      return;
    }
    var len = groupList.length;
    for (var i = 0; i < len; i++) {
      var item = groupList[i];
      if (item && item.selected) {
        exportItem(item);
      }
    }
  }

  function onContextMenu(e) {
    var isTitle;
    var elem = $(e.target).closest('div.w-history-item');
    if (!elem.length) {
      elem = $(e.target).closest('div.w-history-title');
      isTitle = true;
    }
    e.preventDefault();
    if (!elem.length) {
      return;
    }
    var groupList = propsRef.current.data && propsRef.current.data._groupList;
    var item = groupList && groupList[elem.attr('data-index')];
    if (!item) {
      return;
    }
    var noService = !dataCenter.whistleId;
    var disabled = noData(item);
    focusItemRef.current = item;
    contextMenuList[0].name = isTitle ? 'Copy' : 'Copy URL';
    contextMenuList[0].copyText = elem.attr('title');

    for (var i = 1, len = contextMenuList.length; i < len; i++) {
      var ctxMenu = contextMenuList[i];
      ctxMenu.hide = isTitle;
      ctxMenu.disabled = disabled;
      if (i === 6) {
        ctxMenu.hide = noService || isTitle;
      }
    }
    var data = util.getMenuPosition(e, 130, 185 - (isTitle ? 150 : 0) + (noService ? 0 : 30));
    data.className = 'w-keep-history-data';
    data.list = contextMenuList;
    contextMenuRef.current && contextMenuRef.current.show(data);
  }

  function onClickContextMenu(action) {
    switch (action) {
    case 'Copy As cURL':
      return copyAsCURL(null, focusItemRef.current);
    case 'Export':
      return exportItem(focusItemRef.current);
    case 'Replay':
      propsRef.current.onReplay(focusItemRef.current);
      return scrollToTop();
    case 'Replay Times':
      propsRef.current.onReplay(focusItemRef.current, true);
      return scrollToTop();
    case 'Edit':
      return propsRef.current.onEdit(focusItemRef.current);
    case 'createApiTest':
      return util.showService('createApiTest');
    case 'copyAsScript':
      return util.showService('copyAsScript');
    }
  }

  var show = props.show;
  var data = props.data || [];
  var groupList = data._groupList || [];
  var selectedItem;
  var disabled;
  return (
    <div className={'w-layer box w-com-history-data' + (show ? ' w-show' : '')}>
      {data.length ? null : <CloseBtn onClick={props.onClose} />}
      {data.length ?
        <Divider leftWidth="170">
          <div ref={listRef} className="w-com-history-list" onContextMenu={onContextMenu}>
            {groupList.map(function(item, i) {
              if (item.title) {
                return <div className="w-history-title" title={item.title} data-index={i}>{item.title}</div>;
              }
              if (item.selected) {
                selectedItem = item;
                disabled = noData(item);
              }
              return (
                <div className={'w-history-item' + (item.selected ? ' w-selected' : '')}
                  title={item.url} onClick={function () { handleClick(item); }} data-index={i}>
                  <div>{item.url}</div>
                  <p>
                    <i className={'w-req-method-tag w-req-method-tag-' + item.method}>{item.method}</i>
                    <i className="w-req-protocol-tag">{item.protocol}</i>
                    {item.body ? <i className="w-req-type-tag">Body</i> : null}
                  </p>
                </div>
              );
            })}
          </div>
          <div className="fill v-box w-com-history-ctn">
            {selectedItem ? <div className="w-com-history-footer">
              <button
                type="button"
                className="btn btn-secondary"
                disabled={disabled}
                onClick={copyAsCURL}
              >
                As cURL
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={disabled}
                onClick={onReplay}
              >
                Replay
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={disabled}
                onClick={onReplayTimes}
              >
                Replay Times
              </button>
              <button
                type="button"
                className="btn btn-info"
                disabled={disabled}
                onClick={doExport}
              >
                Export
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={disabled}
                onClick={onEdit}
              >
                <Icon name="send" />
                Edit
              </button>
              <CloseBtn onClick={props.onClose} />
            </div> : null}
            {selectedItem ? <pre className={disabled ? 'w-show-loading fill' : 'fill'}>
              {getRaw(selectedItem, disabled)}
              <div className="w-load-tips">Loading...</div>
            </pre> : null}
          </div>
        </Divider> : <div className="w-empty-data">Empty</div>}
      <ContextMenu onClick={onClickContextMenu} ref={contextMenuRef} />
    </div>
  );
}, function(prevProps, nextProps) {
  return !prevProps.show && prevProps.show === nextProps.show;
});

module.exports = HistoryData;
