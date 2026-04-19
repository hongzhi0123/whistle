var React = require('react');
var Composer = require('./composer');
var util = require('./util');
var LazyInit = require('./lazy-init');
var dataCenter = require('./data-center');
var events = require('./events');
var TabMgr = require('./tab-mgr');
var storage = require('./storage');
var Icon = require('./icon');

var DEFAULT_TAB = ' ';

var ComposerList = React.memo(function ComposerList(props) {
  var _React$useState = React.useState(storage.get('activeComposerTab') || DEFAULT_TAB),
      active = _React$useState[0],
      setActive = _React$useState[1];

  React.useEffect(function() {
    events.on('comTabsChange', function () {
      setActive(function(prev) { return prev; }); // Trigger re-render
    });
    events.on('_setComposerData', function() {
      showTab(DEFAULT_TAB);
    });
  }, []);

  function showTab(name) {
    if (active !== name) {
      storage.set('activeComposerTab', name);
      setActive(name);
    }
  }

  var hide = props.hide;
  var modal = props.modal;
  var tabs = dataCenter.getComTabs();
  var activeDefault = active === DEFAULT_TAB;
  var hasActive = activeDefault;
  var elem = tabs.map(function (tab) {
    var pluginName = tab.plugin;
    var activeTab;
    if (active == tab.plugin) {
      activeTab = true;
      hasActive = true;
    }
    var icon = util.getTabIcon(tab);
    return (
      <button
        key={pluginName}
        onClick={function () {
          showTab(pluginName);
        }}
        className={'w-custom-tab-btn btn btn-secondary' + (activeTab ? ' active' : '')}
        title={pluginName}
      >
        {icon ? <img className="w-tab-icon" src={icon} /> : null}
        {tab.name}
      </button>
    );
  });
  if (!hasActive) {
    activeDefault = true;
  }
  return (
    <div
      className={
        'fill v-box w-com-list' + (hide ? ' hide' : '')
      }
    >
      {tabs.length ? (
        <div className="box w-com-tab-list">
          <button
            type="button"
            onClick={function () {
              showTab(DEFAULT_TAB);
            }}
            className={'btn btn-secondary' + (activeDefault ? ' active' : '')}
          >
            <Icon name="send" />Default
          </button>
          <div className="fill w-custom-tabs">{elem}</div>
        </div>
      ) : null}
      <LazyInit inited={!hide}>
        <Composer
          modal={modal}
          disabled={!activeDefault}
          hide={hide || !activeDefault}
        />
      </LazyInit>
      <TabMgr
        modal={modal}
        active={active}
        hide={hide}
        tabs={tabs}
        className="w-custom-tab-panel"
      />
    </div>
  );
});

module.exports = ComposerList;
