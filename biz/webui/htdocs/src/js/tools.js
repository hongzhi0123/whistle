require('../css/tools.css');
var React = require('react');
var $ = require('jquery');
var Console = require('./console-log');
var ServerLog = require('./server-log');
var ToolBox = require('./tool-box');
var events = require('./events');
var LazyInit = require('./lazy-init');
var dataCenter = require('./data-center');
var TabMgr = require('./tab-mgr');

var BtnGroup = require('./btn-group');
var util = require('./util');

var BTNS = [
  {
    name: 'Console',
    icon: 'console',
    active: true
  },
  {
    name: 'Server',
    icon: 'file'
  },
  {
    name: 'Toolbox',
    icon: 'briefcase'
  }
];

var Tools = React.memo(function Tools({ hide }) {
  var tabsRef = React.useRef(null);
  var consoleRef = React.useRef(null);
  var serverLogRef = React.useRef(null);
  var changeTabRef = React.useRef(false);
  
  var _ = React.useState('Console');
  var name = _[0];
  var setName = _[1];
  
  var __ = React.useState(null);
  var plugin = __[0];
  var setPlugin = __[1];

  React.useEffect(function() {
    events.on('toolTabsChange', function () {
      changeTabRef.current = true;
      setName(function(prev) { return prev + ' '; });
    });
  }, []);

  var toggleTabs = function(btn) {
    changeTabRef.current = true;
    setName(btn.name);
    setPlugin(null);
  };

  var showTab = function(index, id) {
    tabsRef.current.handleClick(BTNS[index]);
    if (typeof id === 'string') {
      consoleRef.current.showLogId(id);
      shakeTab();
    }
  };

  var shakeTab = function() {
    util.shakeElem($(tabsRef.current.$el).find('button.active'));
  };

  var clearLogs = function() {
    if (BTNS[0].active) {
      consoleRef.current.clearLogs();
    } else if (BTNS[1].active) {
      serverLogRef.current.clearLogs();
    }
  };

  var onDoubleClickBar = function() {
    if (BTNS[0].active) {
      if (consoleRef.current.container.scrollTop < 5) {
        consoleRef.current.autoRefresh();
      } else {
        consoleRef.current.scrollTop();
      }
    } else if (BTNS[1].active) {
      if (serverLogRef.current.container.scrollTop < 5) {
        serverLogRef.current.autoRefresh();
      } else {
        serverLogRef.current.scrollTop();
      }
    }
  };

  var isActive = function(name) {
    return plugin && plugin.plugin === name;
  };

  var getStyle = function(name) {
    return 'btn btn-secondary' + (isActive(name) ? ' w-spec-active' : '');
  };

  var showCustomTab = function(tab) {
    changeTabRef.current = true;
    tabsRef.current.clearSelection();
    setName(null);
    setPlugin(tab);
  };

  var createCustomTabs = function() {
    var tabs = dataCenter.getToolTabs();
    if (!tabs.length) {
      return;
    }
    return (
      <div className="fill w-custom-tabs">
        {
          tabs.map(function(tab) {
            var pluginName = tab.plugin;
            var icon = util.getTabIcon(tab);
            return (
              <button
                key={'_' + pluginName}
                onClick={function () {
                  showCustomTab(tab);
                }}
                className={'w-custom-tab-btn ' + getStyle(pluginName)}
                title={pluginName}
              >
                {icon ? <img className="w-tab-icon" src={icon} /> : null}
                {tab.name}
              </button>
            );
          })
        }
      </div>
    );
  };

  return (
    <div
      className={
        'fill v-box w-tools' +
        (util.getBool(hide) ? ' hide' : '')
      }
    >
      <BtnGroup
        ref={tabsRef}
        onDoubleClickBar={onDoubleClickBar}
        onClick={toggleTabs}
        onDoubleClick={clearLogs}
        btns={BTNS}
        appendTabs={createCustomTabs()}
      />
      <LazyInit inited={name === BTNS[0].name}>
        <Console ref={consoleRef} hide={!BTNS[0].active} />
      </LazyInit>
      <LazyInit inited={name === BTNS[1].name}>
        <ServerLog ref={serverLogRef} hide={!BTNS[1].active} />
      </LazyInit>
      <LazyInit inited={name === BTNS[2].name}>
        <ToolBox hide={!BTNS[2].active} />
      </LazyInit>
      <TabMgr
        active={plugin && plugin.plugin}
        hide={util.getBool(hide)}
        tabs={dataCenter.getToolTabs()}
        className="w-custom-tab-panel"
      />
    </div>
  );
});

module.exports = Tools;
