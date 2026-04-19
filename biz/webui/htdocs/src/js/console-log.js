var $ = require('jquery');
var React = require('react');

var JSONTree = require('./components/react-json-tree');
var ExpandCollapse = require('./expand-collapse');
var util = require('./util');
var dataCenter = require('./data-center');
var FilterInput = require('./filter-input');
var DropDown = require('./dropdown');
var events = require('./events');
var storage = require('./storage');
var BackToBottomBtn = require('./back-to-bottom-btn');
var useLogMixin = require('./use-log-mixin');
var LOG_TEXT_KEY = useLogMixin.LOG_TEXT_KEY;
var useLogMixinHook = useLogMixin.useLogMixin;

var VIEW_KEY =  window.Symbol ? window.Symbol('view') : 'view';

var LEVELS = [
  { value: '', text: 'All Levels' },
  { value: 'debug', text: 'Debug' },
  { value: 'info', text: 'Info' },
  { value: 'warn', text: 'Warn' },
  { value: 'error', text: 'Error' },
  { value: 'fatal', text: 'Fatal' }
];

function parseLog(log, expandRoot) {
  if (log[VIEW_KEY]) {
    return log[VIEW_KEY];
  }
  try {
    var logText = [];
    var data = JSON.parse(log.text);
    var hasNonStr = data.some(function (obj) {
      return typeof obj !== 'string' || obj === 'undefined';
    });
    log[VIEW_KEY] = data.map(function (data) {
      if (typeof data === 'string' && data !== 'undefined') {
        data = hasNonStr ? '"' + data + '"' : data;
        logText.push(data);
        return <ExpandCollapse text={data} />;
      }
      if (!data || typeof data !== 'object') {
        data = String(data);
        logText.push(data);
        return (
          <ExpandCollapse
            wStyle={{ color: 'var(--c-has)' }}
            text={data}
          />
        );
      }
      logText.push(JSON.stringify(data, null, 2));
      return (
        <JSONTree
          data={data}
          onSearch={function() {
            util.showJSONDialog(data);
          }}
          shouldExpandNode={expandRoot ? undefined : false}
        />
      );
    });
    log[LOG_TEXT_KEY] = logText.join(' ');
    return log[VIEW_KEY];
  } catch (e) {}
  return <ExpandCollapse text={log.text} />;
}

function getLogInfo(log, level) {
  var result = ['Level: ' + level];
  if (log.logId) {
    result.unshift('LogID: ' + log.logId);
  }
  return ' (' + result.join(', ') + ')';
}

var Console = React.memo(function Console(props) {
  var _React$useState = React.useState({
    logIdList: [{ value: '', text: 'All Logs' }],
    logId: '',
    expandRoot: storage.get('expandJsonRoot') != 1
  }),
      extraState = _React$useState[0],
      setExtraState = _React$useState[1];

  var logMixin = useLogMixinHook('console', props, {
    clearListFn: dataCenter.clearLogList,
    pauseFn: dataCenter.pauseConsoleRecord,
    stopFn: dataCenter.stopConsoleRecord
  });

  var state = logMixin.state;
  var logs = state.logs;
  var level = state.level;
  var logIdList = extraState.logIdList;
  var logId = extraState.logId;
  var expandRoot = extraState.expandRoot;
  var containerRef = logMixin.containerRef;
  var contentRef = logMixin.contentRef;
  var handleScroll = logMixin.handleScroll;
  var changeLevel = logMixin.changeLevel;
  var handleFilterChange = logMixin.handleFilterChange;
  var renderCopy = logMixin.renderCopy;
  var renderActionBar = logMixin.renderActionBar;
  var autoRefresh = logMixin.autoRefresh;

  React.useEffect(function() {
    events.on('uploadLogs', logMixin.handleImport);
    dataCenter.on('log', logMixin.updateLogs);

    events.on('consoleImportFile', function (_, file) {
      logMixin.importFile(file);
    });
    events.on('consoleImportData', function (_, data) {
      logMixin.importFile(data);
    });

    var container = containerRef.current;
    if (container) {
      $(container).on('scroll', handleScroll);
    }
    
    return function() {
      events.off('uploadLogs', logMixin.handleImport);
      if (container) {
        $(container).off('scroll', handleScroll);
      }
    };
  }, []);

  function changeLogId(option) {
    showLogId(option.value);
  }

  function showLogId(id) {
    var options = dataCenter.getLogIdOptions(id);
    dataCenter.changeLogId(options.logId);
    setExtraState(function(prev) {
      return Object.assign({}, prev, options);
    });
  }

  function onBeforeShow() {
    showLogId(logId);
  }

  function changeExpandRoot(e) {
    setExtraState(function(prev) {
      return Object.assign({}, prev, { expandRoot: e.target.checked });
    });
  }

  var index = 0;
  var className = props.className;

  return (
    <div
      className={
        'fill v-box w-textarea w-log' + (className ? ' ' + className : '') +
        (props.hide ? ' hide' : '')
      }
    >
      <div className="w-log-action-bar">
        <DropDown
          onBeforeShow={onBeforeShow}
          value={logId}
          help={util.getDocUrl('gui/console.html')}
          onChange={changeLogId}
          options={logIdList}
        />
        <DropDown onChange={changeLevel} options={LEVELS} />
        <label className="w-log-expand-root">
          <input
            type="checkbox"
            defaultChecked={expandRoot}
            onChange={changeExpandRoot}
          />
          Expand JSON Root
        </label>
        {renderActionBar(!util.hasVisibleLog(logs))}
      </div>
      <div ref={containerRef} className="fill w-log-ctn">
        <ul ref={contentRef}>
          {logs.map(function (log) {
            var upper = log.level.toUpperCase();
            var date =
              'Date: ' +
              util.toLocaleString(new Date(log.date)) +
              getLogInfo(log, upper) + '\r\n';
            var hide = log.hide || (level && log.level !== level) ? ' hide' : '';
            if (!hide) {
              ++index;
            }
            return (
              <li
                key={log.id}
                title={upper}
                className={'w-log-item w-' + log.level + hide}
              >
                {renderCopy(date, log)}
                <pre>
                  <strong>#{index}</strong>
                  {date}
                  {parseLog(log, expandRoot)}
                </pre>
              </li>
            );
          })}
        </ul>
      </div>
      <BackToBottomBtn onClick={autoRefresh} />
      <FilterInput onChange={handleFilterChange} />
    </div>
  );
});

module.exports = Console;
