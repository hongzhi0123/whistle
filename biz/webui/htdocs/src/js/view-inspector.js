var React = require('react');
var { useState, useEffect } = require('react');
var events = require('./events');

var ViewInspector = (props) => {
  var [visible, setVisible] = useState(false);

  var showInspectors = () => {
    events.trigger('setActiveSession', props.reqId);
    events.trigger('showInspectors');
  };

  useEffect(() => {
    var handler = (_, newVisible) => {
      setVisible(newVisible);
    };
    
    events.on('showViewInspectorsBtn', handler);
    events.trigger('checkViewInspectors', props.reqId);
    
    // Cleanup function
    return () => {
      // Note: We can't remove the event listener directly as the events module doesn't expose removal
    };
  }, []);

  useEffect(() => {
    if (props.reqId) {
      events.trigger('checkViewInspectors', props.reqId);
    }
  }, [props.reqId]);

  if (!visible || !props.reqId) {
    return null;
  }
  
  return <a className="w-view-inspectors-btn" onClick={showInspectors}>View server-received request data</a>;
};

module.exports = ViewInspector;