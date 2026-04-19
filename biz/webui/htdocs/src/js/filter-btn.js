var React = require('react');
var $ = require('jquery');
var dataCenter = require('./data-center');
var events = require('./events');
var util = require('./util');
var Icon = require('./icon');

function FilterBtn(props) {
  var settingsRef = React.useRef(null);
  var hasFilterTextState = React.useState(!!dataCenter.filterIsEnabled());
  var hasFilterText = hasFilterTextState[0];
  var setHasFilterText = hasFilterTextState[1];

  React.useEffect(function () {
    function onFilterChanged() {
      setHasFilterText(!!dataCenter.filterIsEnabled());
    }
    function onShakeSettings() {
      setTimeout(function () {
        if (settingsRef.current) {
          util.shakeElem($(settingsRef.current));
        }
      }, 100);
    }
    events.on('filterChanged', onFilterChanged);
    events.on('shakeSettings', onShakeSettings);
    return function () {
      events.off('filterChanged', onFilterChanged);
      events.off('shakeSettings', onShakeSettings);
    };
  }, []);

  var hide = props.hide;
  var isNetwork = props.isNetwork;
  var className = props.backRulesFirst || (isNetwork && hasFilterText ? ' w-menu-enable' : '');
  return (
    <a
      ref={settingsRef}
      onClick={props.onClick}
      className={'w-settings-menu' + className}
      style={{ display: hide ? 'none' : '' }}
      draggable="false"
    >
      <Icon name="cog" />
      Settings
    </a>
  );
}

module.exports = FilterBtn;
