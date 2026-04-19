'use strict';

var React = require('react');
var JsonView = require('react-json-view-lite').JsonView;
var ContextMenu = require('../../context-menu');

function deepCopy(obj) {
  if (obj === null || typeof obj !== 'object') {
    return obj;
  }
  if (Array.isArray(obj)) {
    return obj.map(deepCopy);
  }
  var copy = {};
  Object.keys(obj).forEach(function(key) {
    copy[key] = deepCopy(obj[key]);
  });
  return copy;
}

function sortObjectKeys(data, compareFn) {
  if (data === null || typeof data !== 'object' || Array.isArray(data)) {
    return data;
  }
  var sorted = {};
  Object.keys(data).sort(compareFn).forEach(function(key) {
    sorted[key] = sortObjectKeys(data[key], compareFn);
  });
  return sorted;
}

var JSONTree = React.forwardRef(function JSONTree(props, ref) {
  var contextMenuList = [
    { name: 'Copy' },
    { name: 'Copy Key' },
    { name: 'Copy Value' },
    { name: 'Copy Object' },
    { name: 'Copy Key Path' },
    { name: 'Collapse Parent' }
  ];
  var expandMenu;
  var collapseMenu;
  var searchMenu;

  if (props.expandAll) {
    expandMenu = {
      name: 'Expand All',
      onClick: function() {
        props.expandAll();
      }
    };
    contextMenuList.push(expandMenu);
  }
  if (props.collapseAll) {
    collapseMenu = {
      name: 'Collapse All',
      onClick: function() {
        props.collapseAll();
      }
    };
    contextMenuList.push(collapseMenu);
  }
  if (props.onSearch) {
    searchMenu = {
      name: 'Search Object',
      onClick: function() {
        props.onSearch();
      }
    };
    contextMenuList.push(searchMenu);
  }

  var inspectMenu = { name: 'Inspect Value' };
  contextMenuList.push(inspectMenu);

  var contextMenuRef = React.useRef(null);

  React.useImperativeHandle(ref, function() {
    return {
      contextMenu: contextMenuRef.current
    };
  });

  var onContextMenu = React.useCallback(function(e) {
    var $ = ContextMenu.$;
    var target = $(e.target);
    var jsonElement = target.closest('.react-json-view-lite');
    if (!jsonElement.length) {
      return;
    }

    var keyPath = [];
    var current = target;
    while (current.length && !current.is('body')) {
      var key = current.attr('data-key');
      if (key !== undefined) {
        keyPath.unshift(key);
      }
      current = current.parent();
    }

    if (keyPath.length === 0) {
      return;
    }

    var data = props.data;
    var keyPathLen = keyPath.length;
    var showInspect = keyPathLen >= 1 || props.onSearch;
    var copyData = data ? JSON.stringify(data, null, '  ') : '';

    if (data) {
      for (var i = keyPathLen - 1; i >= 0; i--) {
        data = data && data[keyPath[i]];
      }
    }

    var height = 90;
    if (props.onSearch) {
      height += 30;
    }
    if (expandMenu) {
      height += 30;
    }
    if (collapseMenu) {
      height += 30;
    }
    if (searchMenu) {
      height += 30;
    }
    var selectedText = ContextMenu.util.getSelectedText(e.clientX, e.clientY);
    var json = data && showInspect && (typeof data === 'object' ? data : ContextMenu.util.parseJSON(data));
    inspectMenu.hide = !json;
    inspectMenu.onClick = json ? function() {
      ContextMenu.util.showJSONDialog(json, keyPath);
    } : null;
    height += json ? 30 : 0;
    height += selectedText ? 30 : 0;

    var ctxMenu = ContextMenu.util.getMenuPosition(e, 110, height);
    ctxMenu.className = 'w-inspectors-ctx-menu';
    contextMenuList[0].copyText = selectedText;
    contextMenuList[0].hide = !selectedText;
    contextMenuList[1].copyText = keyPath[0];
    contextMenuList[1].hide = false;

    if (data && typeof data === 'object' && !(data instanceof String)) {
      try {
        data = JSON.stringify(data, null, '  ');
      } catch (err) {}
    }
    contextMenuList[2].copyText = data + '';
    contextMenuList[2].hide = false;
    contextMenuList[3].copyText = copyData;
    contextMenuList[3].hide = false;
    contextMenuList[4].copyText = keyPath.join('.');
    contextMenuList[4].hide = keyPathLen <= 1;

    contextMenuList[5].onClick = function() {};
    contextMenuList[5].hide = true;

    var menus = contextMenuList.slice();
    if (!target.closest('span.json-value').length) {
      menus = menus.map(ContextMenu.util.noop);
      menus[1] = contextMenuList[2];
      menus[2] = contextMenuList[1];
    }
    ctxMenu.list = menus;

    if (contextMenuRef.current) {
      contextMenuRef.current.show(ctxMenu);
    }
    e.preventDefault();
    e.stopPropagation();
  }, [props.data, props.onSearch, props.expandAll, props.collapseAll]);

  var shouldExpandNode = React.useCallback(function(level, value, field) {
    if (props.shouldExpandNode) {
      var keyPath = ['root'];
      if (field !== undefined) {
        keyPath.push(field);
      }
      return props.shouldExpandNode(keyPath, value, level);
    }
    return level === 0;
  }, [props.shouldExpandNode]);

  var data = props.data;
  if (props.sortObjectKeys && data && typeof data === 'object') {
    data = sortObjectKeys(deepCopy(data), props.sortObjectKeys);
  }

  return React.createElement(
    'div',
    {
      className: 'w-json-tree react-json-view-lite',
      onContextMenu: onContextMenu
    },
    React.createElement(JsonView, {
      data: data,
      shouldExpandNode: shouldExpandNode
    }),
    React.createElement(ContextMenu, {
      ref: contextMenuRef
    })
  );
});

JSONTree.defaultProps = {
  shouldExpandNode: function(keyPath, data, level) {
    return level === 0;
  },
  hideRoot: false,
  keyPath: ['root'],
  invertTheme: true
};

module.exports = JSONTree;
