require('../css/list.css');
require('../css/files-dialog.css');
var $ = require('jquery');
var util = require('./util');
var React = require('react');
var ReactDOM = require('react-dom');
var message = require('./message');
var Divider = require('./divider');
var Editor = require('./editor');
var FilterInput = require('./filter-input');
var ContextMenu = require('./context-menu');
var dataCenter = require('./data-center');
var events = require('./events');
var iframes = require('./iframes');
var storage = require('./storage');
var RecycleBinDialog = require('./recycle-bin');
var EnabledRulesDialog = require('./enabled-rules');
var Icon = require('./icon');

var hideEnableHTTPSTips = window.location.href.indexOf('hideEnableHTTPSTips=1') !== -1;
var disabledEditor = window.location.href.indexOf('disabledEditor=1') !== -1;
var rulesCtxMenuList = [
  { name: 'Copy', list: [{ name: 'Name' }, { name: 'Rules' }] },
  { name: 'Enable', action: 'Save' },
  { name: 'Create', action: 'Rule' },
  { name: 'Rename' },
  { name: 'Delete' },
  { name: 'Import' },
  { name: 'Export' },
  { name: 'Trash' },
  { name: 'Others', action: 'Plugins', list: [] },
  { name: 'Help', sep: true }
];
var valuesCtxMenuList = [
  { name: 'Copy', list: [{ name: 'Key', action: 'CopyKey' }, { name: 'Value' }] },
  { name: 'Save' },
  { name: 'Create', action: 'Key' },
  { name: 'Rename' },
  { name: 'Delete' },
  { name: 'JSON', list: [{ name: 'Validate' }, { name: 'Format' }, { name: 'Inspect' }] },
  { name: 'Import' },
  { name: 'Export' },
  { name: 'Trash' },
  { name: 'Others', action: 'Plugins', list: [] },
  { name: 'Help', sep: true }
];
var NAME_PREFIX = 'listmodal$';
var JSON_RE = /^\s*(?:[\{｛][\w\W]+[\}｝]|\[[\w\W]+\])\s*$/;
var curTarget;

function getTarget(e) {
  var target = e.target;
  var nodeName = target.nodeName;
  if (nodeName === 'A') {
    return target;
  }
  target = target.parentNode;
  if (target) {
    nodeName = target.nodeName;
    if (nodeName === 'A') {
      return target;
    }
  }
}

function getName(name) {
  if (typeof name !== 'string') {
    return '';
  }
  return name.substring(name.indexOf('_') + 1);
}

function getNameFromTypes(e) {
  var types = e.dataTransfer.types;
  if (!Array.isArray(types)) {
    return;
  }
  var type = util.findArray(types, function (type) {
    if (type && type.indexOf(NAME_PREFIX) === 0) {
      return true;
    }
  });
  return type && type.substring(NAME_PREFIX.length);
}

$(document).on('drop', function () {
  if (curTarget) {
    curTarget.style.background = '';
  }
  curTarget = null;
});

function getSuffix(name) {
  if (typeof name != 'string') {
    return '';
  }
  var index = name.lastIndexOf('.');
  return index == -1 ? '' : name.substring(index + 1);
}

function getCollapseKey(isRules) {
  return isRules ? 'collapseRulesGroups' : 'collapseValuesGroups';
}

function parseListItems(modal, isRules) {
  var list = modal.list;
  var data = modal.data;
  var group;
  var childCount = 0;
  var selectedCount = 0;
  var changed;
  var active;
  var setStatus = function() {
    if (group) {
      group.changed = changed;
      group.childCount = childCount;
      group.selectedCount = selectedCount;
      childCount = 0;
      selectedCount = 0;
      changed = false;
    }
  };
  list.forEach(function(name, i) {
    var item = data[name];
    if (util.isGroup(item.name)) {
      setStatus();
      item.isGroup = true;
      if (group) {
        group.activeGroup = active;
      }
      group = item;
      active = false;
      group.activeGroup = false;
    } else if (group) {
      ++childCount;
      changed = changed || item.changed;
      active = active || item.active;
      if (isRules && item.selected) {
        ++selectedCount;
      }
    }
  });
  if (group) {
    group.activeGroup = active;
  }
  setStatus();
  return list;
}

var List = React.memo(function List(props) {
  var isRules = props.name == 'rules';
  
  var collapseGroupsRef = React.useRef(function() {
    var nodes = util.parseJSON(storage.get(getCollapseKey(isRules)));
    var map = {};
    return Array.isArray(nodes) ? nodes.filter(function(name) {
      if (util.isGroup(name) && name[1] && !map[name]) {
        map[name] = 1;
        return true;
      }
    }) : [];
  }());

  var listRef = React.useRef(null);
  var filterInputRef = React.useRef(null);
  var contextMenuRef = React.useRef(null);
  var recycleBinDialogRef = React.useRef(null);
  var enabledRulesDialogRef = React.useRef(null);
  var itemRefs = React.useRef({});
  var currentFocusItemRef = React.useRef(null);
  var curListLenRef = React.useRef(0);
  var curActiveItemRef = React.useRef(null);

  var modal = props.modal;
  var list = modal.list;
  var data = modal.data;
  var disabled = props.disabled;
  var activeItem = modal.getActive(true) || '';
  var isSub, isHide;
  var draggable = false;
  var activeName = activeItem ? activeItem.name : '';
  var selected = activeItem.selected;
  var enabledRulesCount = dataCenter.enabledRulesCount || 0;
  list = parseListItems(modal, isRules);

  React.useEffect(function() {
    curListLenRef.current = modal.list.length;
    curActiveItemRef.current = modal.getActive();
  });

  if (isRules) {
    draggable = list.length > 2;
    util.triggerRulesActiveChange(activeName);
  } else if (list.length > 1) {
    draggable = true;
    util.triggerValuesActiveChange(activeName);
  }

  function getGroupByName(name) {
    var item = modal.data[name];
    if (!item || util.isGroup(item.name)) {
      return item;
    }
    var i = modal.list.indexOf(name) - 1;
    for (; i >= 0; i--) {
      item = modal.data[modal.list[i]];
      if (util.isGroup(item.name)) {
        return item;
      }
    }
  }

  function getCurGroup(item) {
    item = item || currentFocusItemRef.current;
    return item && getGroupByName(item.name);
  }

  function expandGroup(groupName) {
    var index = collapseGroupsRef.current.indexOf(groupName);
    if (index !== -1) {
      collapseGroupsRef.current.splice(index, 1);
      storage.set(getCollapseKey(isRules), JSON.stringify(collapseGroupsRef.current));
    }
  }

  function ensureVisible(init, activeItem) {
    activeItem = activeItem || modal.getActive();
    if (activeItem) {
      var elem = itemRefs.current[activeItem.name];
      var con = listRef.current;
      if (elem && con) {
        util.ensureVisible(elem, con, init);
      }
    }
  }

  function onClick(item) {
    if (typeof props.onActive != 'function' || props.onActive(item) !== false) {
      modal.setActive(item.name);
      expandGroup(modal.getGroupName(item.name));
    }
  }

  function toggleGroup(item) {
    var index = collapseGroupsRef.current.indexOf(item.name);
    if (index === -1) {
      collapseGroupsRef.current.push(item.name);
    } else {
      collapseGroupsRef.current.splice(index, 1);
    }
    storage.set(getCollapseKey(isRules), JSON.stringify(collapseGroupsRef.current));
  }

  function onDoubleClick(item, okIcon) {
    (item.selected && !item.changed) || okIcon ? onUnselect(item) : onSelect(item);
    var onDoubleClick = props.onDoubleClick;
    typeof onDoubleClick == 'function' && onDoubleClick(item);
  }

  function onSelect(data) {
    var onSelect = props.onSelect;
    typeof onSelect == 'function' && onSelect(data);
  }

  function onUnselect(data) {
    var onUnselect = props.onUnselect;
    typeof onUnselect == 'function' && onUnselect(data);
  }

  function onChange(e) {
    var item = modal.getActive();
    if (!item) return;
    var oldValue = item.value || '';
    var value = e.getValue() || '';
    if (value != oldValue) {
      var hasChanged = modal.hasChanged();
      item.changed = true;
      item.value = value;
      if (!hasChanged) {
        events.trigger('updateGlobal');
      }
    }
  }

  function onFilterChange(keyword) {
    modal.search(keyword, props.name != 'rules');
  }

  function onDragStart(e) {
    var target = getTarget(e);
    var name = target && target.getAttribute('data-name');
    if (name) {
      e.dataTransfer.setData(NAME_PREFIX + name, 1);
      e.dataTransfer.setData('-' + NAME_PREFIX, name);
    }
  }

  function onDragEnter(e) {
    var target = getTarget(e);
    var name = target && target.getAttribute('data-name');
    if (name) {
      curTarget = target;
      curTarget.style.background = 'var(--b-active)';
    }
  }

  function onDragLeave(e) {
    var target = getTarget(e);
    var name = target && target.getAttribute('data-name');
    if (name && curTarget) {
      curTarget.style.background = '';
    }
  }

  function onDrop(e) {
    var info;
    var target = getTarget(e);
    var name = target && target.getAttribute('data-name');
    if (!name && listRef.current) {
      target = $(listRef.current).find('a:last')[0];
    }
    if (target) {
      name = target.getAttribute('data-name');
    }
    var fromName = name && getNameFromTypes(e);
    if (name && fromName && name.toLowerCase() !== fromName) {
      info = { target: target, toName: getName(name) };
    }
    e.stopPropagation();
    if (info) {
      var fromName = getName(e.dataTransfer.getData('-' + NAME_PREFIX));
      var group = collapseGroupsRef.current.indexOf(fromName) !== -1;
      var toName = info.toName;
      var params = { from: fromName, to: toName, group: group };
      info.target.style.background = '';
      var toTop = isRules && toName === 'Default';
      if (toTop) {
        toName = modal.list[1];
        params.to = toName;
        params.toTop = true;
      }
      if (modal.moveTo(fromName, toName, group, toTop)) {
        var nameType = props.name === 'rules' ? 'rules' : 'values';
        dataCenter[nameType].moveTo(params, function (data, xhr) {
          if (!data) {
            util.showSystemError(xhr);
            return;
          }
          if (data.ec === 2) {
            events.trigger(nameType + 'Changed');
          }
        });
        triggerChange('move');
      }
    }
  }

  function formatJson(item) {
    var value = (item && item.value) || '';
    if (/\S/.test(value)) {
      var json = util.parseRawJson(value);
      if (json) {
        json = JSON.stringify(json, null, '  ');
        if (value !== json) {
          item.changed = true;
          item.value = json;
          events.trigger('updateGlobal');
        }
      }
    }
  }

  function showRecycleBin(name) {
    dataCenter[name.toLowerCase()].recycleList(function (data, xhr) {
      if (!data) {
        util.showSystemError(xhr);
        return;
      }
      if (!data.list.length) {
        return message.info('Trash is empty');
      }
      recycleBinDialogRef.current && recycleBinDialogRef.current.show({ name: name, list: data.list });
    });
  }

  function onClickContextMenu(action, e, parentAction, menuName) {
    var name = props.name === 'rules' ? 'Rules' : 'Values';
    switch (parentAction || action) {
    case 'Save':
      events.trigger('save' + name, currentFocusItemRef.current);
      break;
    case 'Rename':
      events.trigger('rename' + name, currentFocusItemRef.current);
      break;
    case 'Delete':
      events.trigger('delete' + name, currentFocusItemRef.current);
      break;
    case 'Rule':
      events.trigger('createRules', [getCurGroup(), currentFocusItemRef.current]);
      break;
    case 'Key':
      events.trigger('createValues', [getCurGroup(), currentFocusItemRef.current]);
      break;
    case 'Export':
      events.trigger('exportData');
      break;
    case 'Import':
      events.trigger('showImportDialog');
      break;
    case 'Trash':
      showRecycleBin(name);
      break;
    case 'Validate':
      var item = currentFocusItemRef.current;
      if (item) {
        if (JSON_RE.test(item.value)) {
          try {
            JSON.parse(item.value);
            message.success('Valid JSON object');
          } catch (e) {
            message.error('Warning: Invalid JSON format in the value of \'' + item.name + '\'. ' + e.message);
          }
        } else {
          message.error('Invalid JSON format');
        }
      }
      break;
    case 'Format':
      formatJson(currentFocusItemRef.current);
      break;
    case 'Inspect':
      if (currentFocusItemRef.current) {
        events.trigger('showJsonViewDialog', currentFocusItemRef.current.value);
      }
      break;
    case 'Help':
      window.open(util.getDocUrl('gui/' + (props.name || 'values') + '.html'));
      break;
    case 'Plugins':
      var activeItem = currentFocusItemRef.current;
      iframes.fork(action, {
        port: dataCenter.getPort(),
        type: props.name === 'rules' ? 'rules' : 'values',
        name: menuName,
        list: modal && modal.getList(),
        activeItem: activeItem,
        selectedItem: modal && modal.getActive(),
        setValue: function(value) {
          value = value || '';
          if (activeItem && value != activeItem.value) {
            activeItem.changed = true;
            activeItem.value = value;
            events.trigger('updateGlobal');
          }
        }
      });
      break;
    }
  }

  function triggerChange(type) {
    var listData = modal.list.map(function(name) {
      var item = data[name];
      return { name: name, value: (item && item.value) || '' };
    });
    util.triggerListChange(props.name || 'values', { type: type, url: location.href, list: listData });
  }

  function onContextMenu(e) {
    var name = $(e.target).closest('a').attr('data-name');
    name = name && getName(name);
    var item = modal.get(name);
    if (!item) {
      name = undefined;
    }
    currentFocusItemRef.current = item;
    var disabledItem = !name;
    var isDefault;
    var pluginItem = isRules ? rulesCtxMenuList[8] : valuesCtxMenuList[9];
    util.addPluginMenus(pluginItem, dataCenter[isRules ? 'getRulesMenus' : 'getValuesMenus'](), isRules ? 7 : 8);
    if (!isRules) {
      valuesCtxMenuList[0].list[0].name = name && util.isGroup(name) ? 'Name' : 'Key';
    }
    var height = (isRules ? 280 : 315) - (pluginItem.hide ? 30 : 0);
    pluginItem.maxHeight = height + 30;
    var menuData = util.getMenuPosition(e, 110, height);
    menuData.className = 'w-contenxt-menu-list';
    if (isRules) {
      menuData.list = rulesCtxMenuList;
      menuData.list[1].disabled = disabledItem;
      menuData.list[1].name = 'Save';
      if (item && !item.changed) {
        if ((dataCenter.isMultiEnv() && name !== 'Default') || util.isGroup(name)) {
          menuData.list[1].disabled = true;
        } else {
          menuData.list[1].name = item.selected ? 'Disable' : 'Enable';
        }
      }
      if (item && item.isDefault) {
        isDefault = true;
      }
      menuData.list[5].disabled = !modal.list.length;
    } else {
      menuData.list = valuesCtxMenuList;
      menuData.list[1].disabled = !item || !item.changed;
      menuData.list[5].disabled = disabledItem;
      menuData.list[6].disabled = !modal.list.length;
    }
    var copyItem = menuData.list[0];
    copyItem.disabled = disabledItem;
    if (!disabledItem) {
      copyItem.list[0].copyText = name;
      if (item.value) {
        copyItem.list[1].disabled = false;
        copyItem.list[1].copyText = item.value;
      } else {
        copyItem.list[1].disabled = true;
      }
    }
    menuData.list[3].disabled = isDefault || disabledItem;
    menuData.list[4].disabled = isDefault || disabledItem;
    contextMenuRef.current && contextMenuRef.current.show(menuData);
    e.preventDefault();
  }

  function enableAllRules() {
    $('.w-enable-rules-menu').trigger('click');
    events.trigger('disableAllRules');
  }

  function showHttpsSettingsDialog() {
    events.trigger('showHttpsSettingsDialog');
  }

  function onFormat(e) {
    formatJson(modal.getActive());
    e.preventDefault();
  }

  function onInspect(e) {
    var item = modal.getActive();
    if (item) {
      events.trigger('showJsonViewDialog', item.value);
      e.preventDefault();
    }
  }

  function showEnabledRules() {
    dataCenter.rules.getEnabledRules(function (data, xhr) {
      if (!data) {
        util.showSystemError(xhr);
        return;
      }
      var enabledRules = [];
      data.list.forEach(function(line) {
        var file = line[1] ? util.SOURCE_SEP + line[1] + ')' : '';
        enabledRules.push(line[0] + file);
      });
      enabledRulesDialogRef.current && enabledRulesDialogRef.current.show(enabledRules);
    });
  }

  return (
    <div className={'v-box fill' +
      (selected && isRules ? ' w-has-selected-rules' : '') +
      (disabled ? ' w-has-selected-disabled' : '') +
      (props.hide ? ' hide' : '')}>
      {disabled || (dataCenter.needEnableHttps() && !hideEnableHTTPSTips && !dataCenter.isPureProxy()) ? (
        <div className="w-record-status">
          {disabled ? 'All rules are currently disabled' :
            'Full functionality of the rules requires activation of the \'Enable HTTPS (Capture Tunnel Traffic)\' option'}
          <button className="btn btn-primary" onClick={disabled ? enableAllRules : showHttpsSettingsDialog}>
            {disabled ? 'Enable' : 'Settings'}
          </button>
        </div>
      ) : null}
      <Divider leftWidth="230">
        <div className="fill v-box w-list-left">
          {isRules ? <div className={'w-enabled-rules-btn' + (enabledRulesCount ? '' : ' w-disabled')} onClick={enabledRulesCount ? showEnabledRules : null}>
            <Icon name="ok" data-name="enabledRules" />
            Enabled Rules ({enabledRulesCount})
          </div> : null}
          <div
            ref={listRef}
            tabIndex="0"
            onContextMenu={onContextMenu}
            onDrop={onDrop}
            className={
              'fill v-box w-list-data ' +
              (props.className || '') +
              (disabled ? ' w-disabled' : '')
            }
          >
            {list.map(function (name, i) {
              var item = data[name];
              var isDefaultRule = isRules && i === 0;
              var isGroup = item.isGroup;
              var title = isGroup ? name.substring(1) : name;
              isSub = isSub || isGroup;
              if (isGroup) {
                isHide = collapseGroupsRef.current.indexOf(name) !== -1;
              }
              return (
                <a
                  tabIndex="0"
                  ref={function(el) { itemRefs.current[name] = el; }}
                  data-name={i + '_' + name}
                  onDragStart={isDefaultRule ? undefined : onDragStart}
                  onDragEnter={onDragEnter}
                  onDragLeave={onDragLeave}
                  onDrop={onDrop}
                  style={{ display: item.hide ? 'none' : null }}
                  key={item.key}
                  data-key={item.key}
                  title={title}
                  draggable={isDefaultRule ? false : draggable}
                  onClick={function () {
                    isGroup ? toggleGroup(item) : onClick(item);
                  }}
                  onDoubleClick={isGroup ? null : function (e) {
                    onDoubleClick(item);
                    e.preventDefault();
                  }}
                  className={util.getClasses({
                    'w-active': !isGroup && item.active,
                    'w-changed': item.changed,
                    'w-selected': !isGroup && item.selected,
                    'w-list-group': isGroup,
                    'w-list-sub': !isGroup && isSub,
                    'w-list-group-active': isGroup && item.activeGroup,
                    'w-hide': !isGroup && isHide,
                    'w-group-empty': isGroup && !item.childCount
                  })}
                >
                  {isGroup ? <Icon name={'triangle-' + (isHide ? 'right' : 'bottom')} /> : null}
                  {title}
                  {isGroup ? <span className={util.getClasses({
                    'w-group-child-num': true,
                    'w-exists-selected': item.selectedCount > 0
                  })}>({item.selectedCount > 0 ? item.selectedCount + '/' : ''}{item.childCount})</span> : <Icon name="ok" />}
                </a>
              );
            })}
          </div>
          <FilterInput ref={filterInputRef} onChange={onFilterChange} />
          <ContextMenu onClick={onClickContextMenu} ref={contextMenuRef} />
          <RecycleBinDialog ref={recycleBinDialogRef} />
          <EnabledRulesDialog ref={enabledRulesDialogRef} />
        </div>
        <Editor
          {...props}
          onChange={onChange}
          readOnly={!activeItem || activeItem.hide || disabledEditor}
          value={activeItem.hide ? '' : activeItem.value}
          mode={isRules ? 'rules' : getSuffix(activeItem.name)}
          onFormat={isRules ? null : onFormat}
          onInspect={isRules ? null : onInspect}
        />
      </Divider>
    </div>
  );
});

module.exports = List;
