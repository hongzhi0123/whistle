var $ = require('jquery');
var React = require('react');
var ExpandCollapse = require('./expand-collapse');
var util = require('./util');
var dataCenter = require('./data-center');
var FilterInput = require('./filter-input');
var events = require('./events');
var DropDown = require('./dropdown');
var BackToBottomBtn = require('./back-to-bottom-btn');
var useLogMixin = require('./use-log-mixin').useLogMixin;

var LEVELS = [
  { value: '', text: 'All Levels' },
  { value: 'debug', text: 'Debug' },
  { value: 'info', text: 'Info/Log' },
  { value: 'warn', text: 'Warn' },
  { value: 'error', text: 'Error' },
  { value: 'fatal', text: 'Fatal' }
];

var ServerLog = React.memo(function ServerLog(props) {
  var logMixin = useLogMixin('server', props, {
    clearListFn: dataCenter.clearSvgLogList,
    pauseFn: dataCenter.pauseServerLogRecord,
    stopFn: dataCenter.stopServerLogRecord
  });

  var state = logMixin.state;
  var logs = state.logs;
  var level = state.level;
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
    dataCenter.on('log', function(_, logs) {
      logMixin.updateLogs(logs);
    });

    events.on('serverImportFile', function (_, file) {
      logMixin.importFile(file);
    });
    events.on('serverImportData', function (_, data) {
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

  var index = 0;

  return (
    <div
      className={
        'fill v-box w-textarea w-server-log' +
        (props.hide ? ' hide' : '')
      }
    >
      <div className="w-log-action-bar">
        <DropDown onChange={changeLevel} options={LEVELS} />
        {renderActionBar(!util.hasVisibleLog(logs))}
      </div>
      <div ref={containerRef} className="fill w-log-ctn">
        <ul ref={contentRef}>
          {logs.map(function (log) {
            var upper = log.level.toUpperCase();
            var text =
              'Date: ' +
              util.toLocaleString(new Date(log.date)) +
              ' (Level: ' + upper + ')' +
              '\r\n' + log.text;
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
                {renderCopy(text)}
                <pre>
                  <strong>#{index}</strong>
                  {text.length >= 2100 ? <ExpandCollapse text={text} /> : text}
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

module.exports = ServerLog;
