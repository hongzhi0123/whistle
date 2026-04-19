var React = require('react');
var Divider = require('./divider');
var util = require('./util');

var RuleList = React.memo(function RuleList(props) {
  var _React$useState = React.useState({ active: 'Default', checkedList: [] }),
      state = _React$useState[0],
      setState = _React$useState[1];

  var active = state.active;
  var checkedList = state.checkedList;
  var modal = props.modal;
  var list = modal.list;
  var activeItem = modal.map[active];
  if (!activeItem) {
    active = list[0];
    activeItem = modal.map[active];
  }

  function onClick(e) {
    setState(function(prev) {
      return Object.assign({}, prev, { active: e.target.getAttribute('data-name') });
    });
  }

  function onChange(e, line) {
    setState(function(prev) {
      var newCheckedList = prev.checkedList.slice();
      var index = newCheckedList.indexOf(line);
      if (e.target.checked) {
        if (index === -1) {
          newCheckedList.push(line);
        }
      } else if (index !== -1) {
        newCheckedList.splice(index, 1);
      }
      props.onChange(newCheckedList);
      return Object.assign({}, prev, { checkedList: newCheckedList });
    });
  }

  return (
    <Divider leftWidth="220" className={props.hide ? ' hide' : ''}>
      <div className="w-list-data w-rule-list-name">
        {list.map(function (item) {
          if (util.isGroup(item.name)) {
            return null;
          }
          var count = 0;
          item.checked = false;
          item.rules.forEach(function(r) {
            if (checkedList.indexOf(r.join(' ')) !== -1) {
              count++;
              item.checked = true;
            }
          });
          return (
            <a
              tabIndex="0"
              key={item.name}
              draggable="false"
              data-name={item.name}
              className={(active === item.name ? 'w-active' : '') + (count ? ' w-bold' : '')}
              onClick={onClick}
            >{item.name + (count ? ' (' + count + ')' : '')}</a>
          );
        })}
      </div>
      <div className="fill w-rule-list-ctn">
        {activeItem && activeItem.rules.map(function (rule) {
          var line = rule.join(' ');
          var checked = checkedList.indexOf(line) !== -1;

          return (
            <label key={line} className={'w-rule-list-item' + (checked ? ' w-bold' : '')}>
              <span><input type="checkbox" checked={checked} onChange={function(e) {
                onChange(e, line, rule, activeItem.rawValues);
              }} /></span>
              <div>
                {rule.map(function (r, i) {
                  return <span key={i}>{r}</span>;
                })}
              </div>
            </label>
          );
        })}
      </div>
    </Divider>
  );
});

module.exports = RuleList;
