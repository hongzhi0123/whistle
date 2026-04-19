require('../css/context-menu.css');
var $ = require('jquery');
var React = require('react');
var ReactDOM = require('react-dom');
var util = require('./util');
var EditorDialog = require('./editor-dialog');
var Icon = require('./icon');

var ContextMenu = React.forwardRef(function ContextMenu(props, ref) {
  var _React$useState = React.useState({}),
      state = _React$useState[0],
      setState = _React$useState[1];

  var stateRef = React.useRef(state);
  stateRef.current = state;

  var containerRef = React.useRef(null);
  var editorDialogRef = React.useRef(null);
  var propsRef = React.useRef(props);
  propsRef.current = props;

  if (!containerRef.current) {
    containerRef.current = document.createElement('div');
  }

  React.useEffect(function () {
    var container = containerRef.current;
    document.body.appendChild(container);

    function onMousedownClick(e) {
      if ($(e.target).closest('.w-ctx-menu').length) {
        if (e.target.nodeName !== 'INPUT') {
          e.preventDefault();
        }
        return;
      }
      hide();
    }
    function onKeydown(e) {
      if (e.keyCode === 9) {
        hide();
      }
    }
    function onResizeBlur() {
      hide();
    }

    $(document).on('mousedown click', onMousedownClick).on('keydown', onKeydown);
    $(window).on('resize blur', onResizeBlur);

    return function () {
      document.body.removeChild(container);
      $(document).off('mousedown click', onMousedownClick).off('keydown', onKeydown);
      $(window).off('resize blur', onResizeBlur);
    };
  }, []);

  function hide() {
    setState({ visible: false });
  }

  function show(data) {
    data.visible = true;
    setState(data);
  }

  function update() {
    if (stateRef.current.visible) {
      setState(function (prev) { return Object.assign({}, prev); });
    }
  }

  function isVisible() {
    return stateRef.current.visible;
  }

  React.useImperativeHandle(ref, function () {
    return {
      show: show,
      hide: hide,
      update: update,
      isVisible: isVisible
    };
  }, []);

  function onClick(e) {
    var target = $(e.target).closest('li');
    e.preventDefault();
    if (
      target.hasClass('w-ctx-sub-menu-list') ||
      target.hasClass('w-ctx-item-disabled')
    ) {
      return;
    }
    var data = stateRef.current;
    !target.hasClass('w-ctx-item-multi') && !data.radio && hide();
    var action = target.attr('data-menu-action');
    if (propsRef.current.onClick) {
      propsRef.current.onClick(
        action,
        e,
        target.attr('data-parent-action'),
        target.attr('data-name')
      );
    }
    if ((e.shiftKey || e.ctrlKey || e.metaKey) && target.attr('data-shift-to-edit')) {
      editorDialogRef.current.show({
        value: target.attr('data-clipboard-text')
      });
    }
    if (data.radio) {
      data.list.forEach(function (item) {
        item.selected = item.action == action;
      });
      setState(function (prev) { return Object.assign({}, prev); });
    }
  }

  function getDialogElement() {
    var data = stateRef.current;
    var list = data.list || [];
    var radio = data.radio;
    return (
      <div
        onClick={onClick}
        className={'w-ctx-menu ' + (data.className || '')}
        onContextMenu={onClick}
        style={{
          left: data.left,
          top: data.top,
          display: data.visible ? '' : 'none'
        }}
      >
        <ul className="w-ctx-menu-list">
          {list.map(function (item) {
            var subList = item.list;
            var shiftToEdit = item.shiftToEdit ? 1 : undefined;
            var multiple = !subList && item.multiple;
            return (
              <li
                data-menu-action={item.action || item.name}
                key={item.name}
                className={
                  'w-ctx-menu-item ' +
                  (item.sep ? 'w-ctx-item-sep' : '') +
                  (item.disabled ? ' w-ctx-item-disabled' : '') +
                  (subList ? ' w-ctx-sub-menu-list' : '') +
                  (item.copyText ? ' w-copy-text' : '')
                }
                data-clipboard-text={item.copyText}
                style={{ display: item.hide ? 'none' : undefined }}
                onClick={item.onClick}
              >
                <label className={'w-ctx-item-tt' + (item.selected ? ' w-ctx-selected' : '')}>
                  {radio ? <span className={'w-ctx-checked' + (item.selected ? ' visible' : '')}>✔️</span> : undefined}
                  {item.icon ? <Icon name={item.icon} /> : null}
                  {multiple ? (
                    <input type="checkbox" checked={item.checked} />
                  ) : null}
                  {item.name}
                </label>
                {subList ? (
                  <Icon name="play" />
                ) : undefined}
                {subList ? <div className="w-ctx-menu-gap"></div> : undefined}
                {subList ? (
                  <ul
                    className="w-ctx-menu-list"
                    style={
                      item.top > 0
                        ? { top: -item.top * 30 - 1, maxHeight: item.maxHeight }
                        : undefined
                    }
                  >
                    {subList.map(function (subItem, i) {
                      return (
                        <li
                          title={subItem.title}
                          data-parent-action={item.action}
                          data-name={subItem.name}
                          data-menu-action={subItem.action || subItem.name}
                          key={i}
                          onClick={subItem.onClick}
                          className={
                            'w-ctx-menu-item ' +
                            (subItem.sep ? 'w-ctx-item-sep' : '') +
                            (subItem.disabled ? ' w-ctx-item-disabled' : '') +
                            (subItem.copyText ? ' w-copy-text' : '')
                          }
                          style={{ display: subItem.hide ? 'none' : undefined }}
                          data-clipboard-text={subItem.copyText}
                          data-shift-to-edit={shiftToEdit}
                        >
                          <label className="w-ctx-item-tt">
                            {subItem.multiple ? (
                              <input
                                type="checkbox"
                                checked={subItem.checked}
                              />
                            ) : null}
                            {subItem.name}
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                ) : undefined}
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  return (
    <>
      <EditorDialog ref={editorDialogRef} />
      {ReactDOM.createPortal(getDialogElement(), containerRef.current)}
    </>
  );
});

ContextMenu.util = util;
ContextMenu.$ = $;

module.exports = ContextMenu;
