var React = require('react');
var util = require('./util');
var TabFrame = require('./tab-frame');
var events = require('./events');

var MAX_IFRAME_COUNT = 6;

var TabMgr = React.memo(function TabMgr(props) {
  var initedTabsRef = React.useRef({});
  var tabRefs = React.useRef({});

  React.useEffect(function() {
    events.on('setComposer', function () {
      var modal = !props.hide && props.modal;
      if (modal) {
        var elem = tabRefs.current[props.active];
        elem && elem.compose && elem.compose(modal);
      }
    });
  }, [props.hide, props.modal, props.active]);

  function isInited(tab) {
    var cache = initedTabsRef.current;
    var action = tab.action;
    var exists = cache[action] != null;
    if (props.active !== tab.plugin) {
      return exists;
    }
    if (exists) {
      cache[action] = Date.now();
      return true;
    }
    var keys = Object.keys(cache);
    if (keys.length >= MAX_IFRAME_COUNT) {
      var minTime;
      var destroyKey;
      keys.forEach(function (key) {
        var time = cache[key];
        if (minTime == null || minTime > time) {
          minTime = time;
          destroyKey = key;
        }
      });
      if (destroyKey) {
        delete cache[destroyKey];
      }
    }
    initedTabsRef.current[action] = Date.now();
    return true;
  }

  var tabs = props.tabs;
  var hide = props.hide;
  var active = props.active;
  var hideAll = true;
  var renderedTabs = tabs.map(function (tab) {
    var hideTab = hide || active !== tab.plugin;
    if (!hideTab) {
      hideAll = false;
    }
    return (
      isInited(tab) && (
        <TabFrame
          ref={function(ref) { tabRefs.current[tab.plugin] = ref; }}
          key={tab.plugin}
          src={tab.action}
          hide={hideTab}
        />
      )
    );
  });
  return (
    <div
      className={
        'fill v-box ' +
        (props.className || '') +
        (hideAll ? ' hide' : '')
      }
    >
      {renderedTabs}
    </div>
  );
});

module.exports = TabMgr;
