require('../css/dropdown.css');
var React = require('react');
var util = require('./util');
var Icon = require('./icon');

function DropDown(props) {
  var selectedOptionState = React.useState(null);
  var selectedOption = selectedOptionState[0];
  var setSelectedOption = selectedOptionState[1];
  var hoverState = React.useState(false);
  var hover = hoverState[0];
  var setHover = hoverState[1];

  var onChange = React.useCallback(function (option) {
    if (props.onChange) {
      props.onChange(option);
    }
    if (props.value == null) {
      setSelectedOption(option);
    }
  }, [props.onChange, props.value]);

  var onMouseEnter = React.useCallback(function () {
    if (props.onBeforeShow) {
      props.onBeforeShow();
    }
    setHover(true);
  }, [props.onBeforeShow]);

  var onMouseLeave = React.useCallback(function () {
    setHover(false);
  }, []);

  var help = props.help;
  var options = props.options || [];
  var firstOption = options[0] || {};
  var disabled = props.disabled;

  var getSelectedOption = function () {
    var value = props.value;
    if (value == null) {
      return;
    }
    return util.findArray(options, function (item) {
      return item === value || item.value === value;
    });
  };

  var curSelected = getSelectedOption() || selectedOption || firstOption;

  return (
    <div
      className="dropdown w-dropdown"
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      <div
        style={{
          color:
            curSelected === firstOption
              ? undefined
              : curSelected.color || 'var(--c-error)'
        }}
        title={curSelected.text}
        className={
          'dropdown-toggle w-dropdown-text' + (disabled ? ' w-disabled' : '')
        }
      >
        {curSelected.icon ? (
          <Icon name={curSelected.icon} />
        ) : undefined}
        {curSelected.text}
      </div>
      <ul
        style={{
          display: !disabled && hover ? 'block' : 'none',
          padding: help ? undefined : 0
        }}
        className="dropdown-menu"
      >
        {options.map(function (option) {
          return (
            <li
              key={option.value}
              title={option.text}
              data-value={option.value}
              onClick={function () {
                onMouseLeave();
                if (option === curSelected) {
                  return;
                }
                onChange(option);
              }}
            >
              {option.icon ? <Icon name={option.icon} /> : undefined}
              {option.text}
            </li>
          );
        })}
        {help ? <li role="separator" className="divider"></li> : undefined}
        {help ? (
          <li style={{ padding: 0 }}>
            <a href={help} target="_blank" rel="noreferrer">
              <Icon name="question-sign" />
              Help
            </a>
          </li>
        ) : undefined}
      </ul>
    </div>
  );
}

module.exports = DropDown;
