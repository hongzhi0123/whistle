var $ = require('jquery');
var React = require('react');
var { useState, useEffect, useRef, useCallback } = require('react');
var util = require('./util');
var storage = require('./storage');
var Divider = require('./divider');
var ReqData = require('./req-data');
var Detail = require('./detail');
var events = require('./events');

var getWidth = function (vertical) {
  var docElem = document.documentElement;
  if (vertical) {
    return Math.max(Math.floor(docElem.clientHeight / 2), 360);
  }
  return Math.max(Math.floor(docElem.clientWidth / 3), 572);
};

var Network = (props) => {
  var [state, setState] = useState(() => {
    var dockToBottom = storage.get('dockToBottom');
    if (dockToBottom == null && /[&#?]dockToBottom=true(?:&|$|#)/.test(window.location.search)) {
      dockToBottom = true;
    }
    return {
      dockToBottom: dockToBottom,
      rightWidth: getWidth(dockToBottom)
    };
  });
  
  var dividerRef = useRef();

  var onDockChange = useCallback(() => {
    var dockToBottom = !state.dockToBottom;
    storage.set('dockToBottom', dockToBottom ? 1 : '');
    setState(prevState => ({
      dockToBottom: dockToBottom,
      rightWidth: getWidth(dockToBottom)
    }));
    
    // Execute after state update
    setTimeout(() => {
      if (dividerRef.current && typeof dividerRef.current.reset === 'function') {
        dividerRef.current.reset();
      }
      var elems = document.querySelectorAll('.w-detail .w-divider');
      elems.forEach(function (elem) {
        if (window.MouseEvent) {
          elem.dispatchEvent(new MouseEvent('dblclick', {
            bubbles: true,
            cancelable: true,
            view: window
          }));
        }
      });
    }, 0);
  }, [state.dockToBottom]);

  useEffect(() => {
    var handlerKeyDown = function (e) {
      if (props.hide) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.keyCode == 68) {
        if (
          !util.isFocusEditor() &&
          !$(e.target).closest('.w-frames-list').length
        ) {
          var modal = props.modal;
          if (e.shiftKey) {
            if (modal && modal.removeUnselectedItems()) {
              setState(prev => ({...prev}));
            }
          } else {
            if (modal && modal.removeSelectedItems()) {
              setState(prev => ({...prev}));
            }
          }
        }
      }
    };

    var handlerFKey = function (e) {
      if (e.keyCode === 123) {
        if (!props.hide) {
          onDockChange();
        }
        e.preventDefault();
      }
    };

    $(window)
      .on('keydown', handlerKeyDown)
      .on('keydown', handlerFKey);

    events.trigger('networkDidMount');
    events.on('toggleNetworkDock', onDockChange);

    // Cleanup
    return () => {
      $(window)
        .off('keydown', handlerKeyDown)
        .off('keydown', handlerFKey);
      events.off('toggleNetworkDock', onDockChange);
    };
  }, [props.hide, props.modal, onDockChange]);

  var modal = props.modal;
  var dockToBottom = state.dockToBottom;

  return (
    <div className={'v-box fill' + (props.hide ? ' hide' : '')}>
      <Divider
        ref={dividerRef}
        vertical={dockToBottom}
        rightWidth={state.rightWidth}
      >
        <ReqData modal={modal} />
        <Detail
          dockToBottom={dockToBottom}
          onDockChange={onDockChange}
          modal={modal}
          rulesModal={props.rulesModal}
        />
      </Divider>
    </div>
  );
};

module.exports = Network;