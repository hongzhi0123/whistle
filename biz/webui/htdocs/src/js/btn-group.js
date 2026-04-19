require('../css/btn-group.css');
var React = require('react');
var { useState, useCallback } = require('react');
var util = require('./util');
var Icon = require('./icon');

var BtnGroup = (props) => {
  var [curBtn, setCurBtn] = useState(null);

  var clearSelection = useCallback(() => {
    var list = props.tabs || props.btns;
    list.forEach(function (btn) {
      btn.active = false;
    });
  }, [props.tabs, props.btns]);

  var handleClick = useCallback((btn) => {
    if (btn.active || btn.disabled) {
      return;
    }
    clearSelection();
    btn.active = true;
    if (!props.onClick || props.onClick(btn)) {
      setCurBtn(btn);
    }
  }, [props.onClick, clearSelection]);

  var onDoubleClick = useCallback((e) => {
    if (props.onDoubleClick) {
      props.onDoubleClick(e);
    }
    e.stopPropagation();
  }, [props.onDoubleClick]);

  var tabs = props.tabs;
  var isSmall = props.type === 's';
  var list = tabs || props.btns;
  var disabled = util.getBool(props.disabled);

  return (
    <div
      onDoubleClick={props.onDoubleClickBar}
      className={
        'btn-group btn-group-sm ' +
        (tabs ? 'w-tabs-sm' : 'w-btn-group-sm') +
        (isSmall ? ' small' : '')
      }
    >
      {list.map(function (btn) {
        btn.disabled = disabled;
        var icon = btn.icon ? <Icon name={btn.icon} /> : '';
        var clazz = btn.className ? ' ' + btn.className : '';
        btn.key = btn.key || util.getKey();

        return (
          <button
            onClick={function () {
              handleClick(btn);
            }}
            onDoubleClick={onDoubleClick}
            key={btn.key}
            type="button"
            data-name={btn.name}
            style={{ display: btn.hide ? 'none' : undefined }}
            title={btn.title}
            className={
              'btn btn-secondary' +
              (btn.active && !disabled ? ' active' : '') +
              clazz
            }
          >
            {icon}
            {btn.display || btn.name}
          </button>
        );
      })}
      {props.appendTabs || props.appendBtns}
      {props.dockBtn}
    </div>
  );
};

module.exports = BtnGroup;