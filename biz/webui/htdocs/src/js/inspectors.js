var React = require('react');
var util = require('./util');
var Inspector = require('./inspector');
var Frames = require('./frames');
var LazyInit = require('./lazy-init');
var dataCenter = require('./data-center');
var events = require('./events');
var TabMgr = require('./tab-mgr');
var ContextMenu = require('./context-menu');
var Properties = require('./properties');
var Icon = require('./icon');

var Inspectors = React.memo(function Inspectors(props) {
  var _React$useState = React.useState({ activeName: 'Request', urlModal: { URL: '' } }),
      state = _React$useState[0],
      setState = _React$useState[1];

  React.useEffect(function() {
    events.on('tabsChange', function () {
      setState(function(prev) { return Object.assign({}, prev); });
    });
    events.on('showFrames', function () {
      showTab('Frames');
    });
  }, []);

  function showTab(name) {
    setState(function(prev) {
      if (prev.activeName !== name) {
        return Object.assign({}, prev, { activeName: name });
      }
      return prev;
    });
  }

  function isActive(name) {
    return state.activeName === name;
  }

  function getStyle(name) {
    return 'btn btn-secondary' + (isActive(name) ? ' w-spec-active' : '');
  }

  var modal = props.modal;
  var urlModal = Object.assign({}, state.urlModal);
  var hideFrames = !isActive('Frames');
  var hide = util.getBool(props.hide);
  var tabs = dataCenter.getTabs();
  var active = state.activeName;
  urlModal.URL = modal && ((modal.isHttps ? 'tunnel://' : '') + modal.url);

  return (
    <div
      className={
        'fill v-box w-detail-inspectors' + (hide ? ' hide' : '')
      }
    >
      <Properties className="w-detail-inspectors-url" modal={urlModal}  showEnableBtn={true} />
      <div className="box w-detail-inspectors-title w-detail-inspectors-tabs">
        <button
          type="button"
          onClick={function () {
            showTab('Request');
          }}
          className={getStyle('Request')}
        >
          <Icon name="arrow-right" />Request
        </button>
        <button
          type="button"
          onClick={function () {
            showTab('Frames');
          }}
          className={getStyle('Frames')}
        >
          <Icon name="menu-hamburger" />Frames
        </button>
        <div className="fill w-custom-tabs">
          {tabs.map(function (tab) {
            var pluginName = tab.plugin;
            var icon = util.getTabIcon(tab);
            return (
              <button
                key={pluginName}
                onClick={function () {
                  showTab(pluginName);
                }}
                className={'w-custom-tab-btn ' + getStyle(pluginName)}
                title={pluginName}
              >
                {icon ? <img className="w-tab-icon" src={icon} /> : null}
                {tab.name}
              </button>
            );
          })}
        </div>
      </div>
      <Inspector hide={!isActive('Request')} modal={modal} />
      <LazyInit inited={!hideFrames}>
        <Frames hide={hideFrames} data={modal} frames={props.frames} />
      </LazyInit>
      <TabMgr
        active={active}
        hide={hide}
        tabs={tabs}
        className="w-custom-tab-panel"
      />
      <ContextMenu />
    </div>
  );
});

module.exports = Inspectors;
