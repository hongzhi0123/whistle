var events = require('./events');

var React = require('react');
var MenuItem = require('./menu-item');
var Icon = require('./icon');
require('../css/record-btn.css');


var PAUSE_OPTION = {
  name: 'Pause Record',
  icon: 'minus-sign',
  id: 'pause'
};
var STOP_OPTION = {
  name: 'Stop Record',
  icon: 'stop',
  id: 'stop'
};
var ACTION_OPTIONS = [
  PAUSE_OPTION,
  {
    name: 'Scroll To Top',
    icon: 'arrow-up',
    id: 'top'
  },
  {
    name: 'Scroll To Bottom',
    icon: 'arrow-down',
    id: 'bottom'
  }
];

var RecordBtn = React.memo(function RecordBtn({ onClick, hide, disabledRecord }) {
  var _ = React.useState({ stop: false, pause: false, showActionOptions: false });
  var state = _[0];
  var setState = _[1];

  var stop = state.stop;
  var pause = state.pause;
  var showActionOptions = state.showActionOptions;

  var onClickHandler = function() {
    var newStop = !stop;
    setState(function(prev) {
      prev.pause = false;
      prev.stop = newStop;
      return { stop: newStop, pause: false, showActionOptions: prev.showActionOptions };
    });
    ACTION_OPTIONS[0] = PAUSE_OPTION;
    onClick(newStop ? 'stop' : 'refresh');
  };

  React.useEffect(function() {
    events.on('toggleNetworkState', onClickHandler);
  }, []);

  var enable = function(flag) {
    if (flag === 'stop') {
      if (stop && !pause) {
        return;
      }
    } else if (flag === 'pause') {
      if (pause) {
        return;
      }
    } else {
      if (stop || pause) {
        onClickHandler();
      }
      return;
    }

    onClickOption({ id: flag });
  };

  var showActionOptionsHandler = function() {
    setState(function(prev) {
      return { stop: prev.stop, pause: prev.pause, showActionOptions: true };
    });
  };

  var hideActionOptionsHandler = function() {
    setState(function(prev) {
      return { stop: prev.stop, pause: prev.pause, showActionOptions: false };
    });
  };

  var onClickOption = function(option) {
    if (option.id === 'pause') {
      ACTION_OPTIONS[0] = STOP_OPTION;
      setState(function(prev) {
        return { stop: true, pause: true, showActionOptions: prev.showActionOptions };
      });
    } else if (option.id === 'stop') {
      ACTION_OPTIONS[0] = PAUSE_OPTION;
      setState(function(prev) {
        return { stop: true, pause: false, showActionOptions: prev.showActionOptions };
      });
    }
    onClick(option.id);
    hideActionOptionsHandler();
  };

  var disabled = stop || pause;
  var title = 'Click to ' + (disabled ? 'start' : 'stop') + ' record';

  return (
    <div
      onMouseEnter={showActionOptionsHandler}
      onMouseLeave={hideActionOptionsHandler}
      className={
        'w-menu-wrapper w-switch-btn w-menu-auto' +
        (showActionOptions ? ' w-menu-wrapper-show' : '') +
        (hide ? ' hide' : '')
      }
    >
      <a
        onClick={onClickHandler}
        draggable="false"
        className={'w-scroll-menu' + (disabled ? ' w-pause' : '') + (disabledRecord ? ' w-disabled' : '')}
        title={title}
      >
        <Icon name={pause ? 'minus-sign' : 'stop'} />
        Record
      </a>
      <MenuItem
        options={ACTION_OPTIONS}
        className="w-remove-menu-item"
        onClickOption={onClickOption}
      />
    </div>
  );
});

module.exports = RecordBtn;
