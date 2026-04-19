var React = require('react');
var events = require('./events');
var Icon = require('./icon');

function UpdateAllBtn(props) {
  var [disabled, setDisabled] = React.useState(true);

  React.useEffect(() => {
    var handleSetUpdateAllBtnState = function (_, hasNewPlugin) {
      setDisabled(!hasNewPlugin);
    };
    events.on('setUpdateAllBtnState', handleSetUpdateAllBtnState);
    return () => {
      events.off('setUpdateAllBtnState', handleSetUpdateAllBtnState);
    };
  }, []);

  const updateAllPlugins = () => {
    !disabled && events.trigger('updateAllPlugins');
  };

  var hide = disabled || props.hide;
  return (
    <a
      onClick={updateAllPlugins}
      className={'w-plugins-menu w-plugin-update-btn' + (hide ? ' hide' : '')}
      draggable="false"
    >
      <Icon name="refresh" />
      Update
    </a>
  );
}


module.exports = UpdateAllBtn;
