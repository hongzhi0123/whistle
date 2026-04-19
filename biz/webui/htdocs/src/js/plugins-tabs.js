var React = require('react');
var util = require('./util');
var TabMgr = require('./tab-mgr');

var PluginsTabs = React.memo(function PluginsTabs(props) {
  var tabs = props.tabs;
  var hide = props.hide;
  var single = tabs.length < 2;
  var tab = tabs[0];
  var active = single ? (tab && tab.plugin) : React.useState(tab && tab.plugin)[0];

  function onSelect(tab) {
    // State handled by parent or useState would go here
  }

  return (
    <div className={'fill box w-plugins-tabs' + (hide ? ' hide' : '')}>
      <div className={'w-plugins-tabs-list' + (single ? ' hide' : '')}>
        {tabs.map(function (tab) {
          return (
            <button
              key={tab.plugin}
              onClick={function () {
                onSelect(tab);
              }}
              className={
                'btn btn-secondary' + (active == tab.plugin ? ' active' : '')
              }
              title={'[' + tab.plugin + '] ' + tab.name}
            >
              {tab.name}
            </button>
          );
        })}
      </div>
      <TabMgr active={active} hide={hide} tabs={tabs} />
    </div>
  );
});

module.exports = PluginsTabs;
