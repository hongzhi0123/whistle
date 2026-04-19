var React = require('react');
var util = require('./util');
var dataCenter = require('./data-center');
var events = require('./events');
var getBridge = require('./bridge');
var IFrame = require('./iframe');

var modal = dataCenter.networkModal;

function onWhistleInspectorCustomTabReady(init, win) {
  if (typeof init === 'function') {
    init(getBridge(win));
  }
}

var TabFrame = React.memo(function TabFrame(props) {
  var iframeRef = React.useRef(null);
  var composeItemRef = React.useRef(null);

  var url = props.src;
  url += url.indexOf('?') === -1 ? '?' : '&';
  var iframeUrl = url + '???_WHISTLE_PLUGIN_INSPECTOR_TAB_' + dataCenter.getPort() + '???';

  function handlePush(_, item, comItem) {
    try {
      var win = iframeRef.current && iframeRef.current.getWindow();
      if (
        win &&
        typeof win.__pushWhistle5b6af7b9884e1165SessionActive__ === 'function'
      ) {
        if (comItem) {
          win.__pushWhistle5b6af7b9884e1165SessionActive__(null, null, comItem);
          comItem = null;
        } else if (props.hide) {
          win.__pushWhistle5b6af7b9884e1165SessionActive__(null, true);
        } else {
          win.__pushWhistle5b6af7b9884e1165SessionActive__(
            item || modal.getActive()
          );
        }
      }
    } catch (e) {}
    composeItemRef.current = comItem;
  }

  React.useEffect(function() {
    events.on('selectedSessionChange', handlePush);
    return function() {
      events.off('selectedSessionChange', handlePush);
    };
  }, []);

  React.useEffect(function() {
    handlePush();
  });

  function onLoad() {
    if (composeItemRef.current) {
      handlePush(null, null, composeItemRef.current);
      composeItemRef.current = null;
    }
  }

  function compose(item) {
    handlePush(null, null, item);
  }

  window.onWhistleInspectorCustomTabReady = onWhistleInspectorCustomTabReady;
  var display = props.hide ? 'none' : undefined;
  return (
    <IFrame
      onLoad={onLoad}
      ref={iframeRef}
      src={iframeUrl}
      style={{ display: display }}
    />
  );
});

module.exports = TabFrame;
