require('../css/detail.css');
var $ = require('jquery');
var React = require('react');
var ReactDOM = require('react-dom');
var events = require('./events');
var BtnGroup = require('./btn-group');
var Overview = require('./overview');
var Inspectors = require('./inspectors');
var Timeline = require('./timeline');
var ComposerList = require('./composer-list');
var Tools = require('./tools');
var Saved = require('./saved');
var util = require('./util');
var Icon = require('./icon');

var TABS = [
  { name: 'Overview', icon: 'eye-open' },
  { name: 'Inspectors', icon: 'search' },
  { name: 'Timeline', icon: 'time' },
  { name: 'Composer', icon: 'send' },
  { name: 'Tools', icon: 'heart' },
  { name: 'Saved', icon: 'saved' }
];

function ReqData(props) {
  var _React$useState = React.useState({
        tabs: TABS,
        initedOverview: false,
        initedInspectors: false,
        initedFrames: false,
        initedTimeline: false,
        initedComposer: false,
        initedTools: false,
        initedSaved: false
      }),
      state = _React$useState[0],
      setState = _React$useState[1];

  var stateRef = React.useRef(state);
  stateRef.current = state;

  var tabsWrapRef = React.useRef(null);
  var toolsRef = React.useRef(null);
  var activeItemRef = React.useRef(null);
  var propsRef = React.useRef(props);
  propsRef.current = props;

  function selectTab(tab) {
    stateRef.current.tabs.forEach(function (t) {
      t.active = false;
    });
    tab.active = true;
    stateRef.current.tab = tab;
    stateRef.current['inited' + tab.name] = true;
  }

  function toggleTab(tab, callback) {
    if (tab.name === 'Inspectors' && stateRef.current.initedInspectors) {
      var inspectors = $('.w-detail-inspectors');
      if (inspectors.length) {
        var detail = $('.w-detail');
        detail.find('>.fill').addClass('hide');
        inspectors.removeClass('hide');
        var btnGroup = detail.find('>.w-tabs-sm>button');
        btnGroup.removeClass('active');
        btnGroup.eq(1).addClass('active');
      }
    }
    selectTab(tab);
    setState(function (prev) { return Object.assign({}, prev, { tab: tab }); });
    if (callback) {
      setTimeout(callback, 0);
    }
  }

  function showComposer(item) {
    if (item) {
      activeItemRef.current = item;
    }
    toggleTab(stateRef.current.tabs[3], function () {
      item && events.trigger('setComposer');
    });
  }

  function isShowingSaved() {
    var tab = stateRef.current.tab;
    return tab && tab.name === 'Saved';
  }

  function shakeSavedTab() {
    if (tabsWrapRef.current) {
      util.shakeElem($(tabsWrapRef.current).find('button[data-name="Saved"]'));
    }
  }

  function shakeComposerTab() {
    if (tabsWrapRef.current) {
      util.shakeElem($(tabsWrapRef.current).find('button[data-name="Composer"]'));
    }
  }

  React.useEffect(function () {
    if (propsRef.current.data) {
      return;
    }
    var tabs = stateRef.current.tabs;
    var timer;
    function doUpdate() {
      setState(function (prev) { return Object.assign({}, prev); });
    }
    events
      .on('showOverview', function () {
        events.trigger('overviewScrollTop');
        toggleTab(tabs[0]);
      })
      .on('showInspectors', function () {
        toggleTab(tabs[1]);
      })
      .on('showTimeline', function () {
        toggleTab(tabs[2]);
      })
      .on('showLog', function (_, data) {
        toggleTab(tabs[4], function () {
          if (typeof data === 'string') {
            toolsRef.current && toolsRef.current.showTab(0, data);
          } else if (data) {
            events.trigger('uploadLogs', data);
            toolsRef.current && toolsRef.current.shakeTab();
          }
        });
      })
      .on('composer', function (e, item) {
        var modal = propsRef.current.modal;
        showComposer(item || (modal && modal.getActive()));
        setTimeout(function () {
          shakeComposerTab();
        }, 100);
      })
      .on('showComposerTab', function () {
        showComposer();
      })
      .on('networkStateChange', function () {
        clearTimeout(timer);
        timer = setTimeout(doUpdate, 100);
      })
      .on('toggleDetailTab', function () {
        var tab = stateRef.current.tab;
        if (tab === tabs[0]) {
          toggleTab(tabs[1]);
        } else if (tab === tabs[1]) {
          toggleTab(tabs[2]);
        } else {
          toggleTab(tabs[0]);
        }
      })
      .on('shakeSavedTab', shakeSavedTab);
  }, []);

  function onDragEnter(e) {
    if (e.dataTransfer.types.indexOf('reqdataid') != -1) {
      !isShowingSaved() && showComposer();
      e.preventDefault();
    }
  }

  function getItemById(id, list) {
    for (var i = 0, len = list.length; i < len; i++) {
      var item = list[i];
      if (item && item.id === id) {
        return item;
      }
    }
  }

  function onDrop(e) {
    var modal = propsRef.current.modal;
    var id = e.dataTransfer.getData('reqDataId');
    var list = modal && modal.list;
    var len = list && list.length;
    if (!id || !len) {
      return;
    }
    var item = getItemById(id, list);
    if (isShowingSaved()) {
      return events.trigger('saveSessions', [item]);
    }
    item && showComposer(item);
  }

  function onDoubleClick() {
    events.trigger('ensureSelectedItemVisible');
  }

  var modal = props.modal;
  var data = props.data;
  var tabs = state.tabs;
  var selectedList = !data && modal && modal.getSelectedList();
  var activeItem;
  var overview;
  if (selectedList && selectedList.length > 1) {
    overview = {
      req: {
        size: 0,
        unzipSize: 0,
        headers: {}
      },
      res: {
        size: 0,
        unzipSize: 0,
        headers: {}
      }
    };
    selectedList.forEach(function (item) {
      if (overview.startTime == null || overview.startTime > item.startTime) {
        overview.startTime = item.startTime;
      }
      if (overview.endTime == null || overview.endTime < item.endTime) {
        overview.endTime = item.endTime;
      }
      var req = item.req;
      if (req.size > 0) {
        overview.req.size += req.size;
        overview.req.unzipSize +=
          req.unzipSize == null ? req.size : req.unzipSize;
      }
      var res = item.res;
      if (res.size > 0) {
        overview.res.size += res.size;
        overview.res.unzipSize +=
          res.unzipSize == null ? res.size : res.unzipSize;
      }
    });
  } else if (data) {
    overview = activeItem = data;
  } else {
    overview = activeItem = modal && modal.getActive();
    if (!activeItem || activeItem.hide) {
      overview = activeItem = selectedList && selectedList[0];
    }
  }
  var curTab = state.tab;
  if (!curTab && overview) {
    curTab = tabs[0];
    tabs.forEach(function (tab) {
      tab.active = false;
    });
    selectTab(curTab);
  }
  var name = curTab && curTab.name;
  var frames = activeItem && activeItem.frames;
  var dockToBottom = props.dockToBottom;

  return (
    <div
      className={
        'fill v-box w-detail' +
        (dockToBottom ? ' w-detail-bottom' : '')
      }
      onDragEnter={onDragEnter}
      onDrop={onDrop}
    >
      <div ref={tabsWrapRef}>
        <BtnGroup
          dockBtn={
            <button
              onClick={props.onDockChange}
              className="w-dock-btn"
              title={
                'Dock to ' + (dockToBottom ? 'right' : 'bottom') + ' (F12)'
              }
            >
              <Icon name={'menu-' + (dockToBottom ? 'right' : 'down')} className={data ? 'hide' : ''} />
            </button>
          }
          onDoubleClick={onDoubleClick}
          onClick={toggleTab}
          tabs={tabs}
        />
      </div>
      {state.initedOverview ? (
        <Overview modal={overview} rulesModal={props.rulesModal} hide={name != tabs[0].name} />
      ) : null}
      {state.initedInspectors ? (
        <Inspectors
          modal={activeItem}
          frames={frames}
          hide={name != tabs[1].name}
        />
      ) : null}
      {state.initedTimeline ? (
        <Timeline data={data} modal={modal} hide={name != tabs[2].name} />
      ) : null}
      {state.initedComposer ? (
        <ComposerList
          modal={activeItemRef.current}
          hide={name != tabs[3].name}
        />
      ) : null}
      {state.initedTools ? <Tools ref={toolsRef} hide={name != tabs[4].name} /> : null}
      {state.initedSaved ? <Saved hide={name != tabs[5].name} /> : null}
    </div>
  );
}

module.exports = ReqData;
