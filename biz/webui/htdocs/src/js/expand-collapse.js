var React = require('react');
var { useState, useEffect } = require('react');
var util = require('./util');

var MIN_LENGTH = 1024;
var EXPAND_LENGTH = 1024 * 32;
var MAX_LENGTH = EXPAND_LENGTH * 3;

var ExpandCollapse = (props) => {
  var [expandLength, setExpandLength] = useState(MIN_LENGTH);

  useEffect(() => {
    if (
      props.text !== props.prevText ||
      props.wStyle !== props.prevWStyle
    ) {
      setExpandLength(MIN_LENGTH);
    }
  }, [props.text, props.wStyle]);

  var onCollapse = () => {
    setExpandLength(MIN_LENGTH);
  };

  var onExpand = () => {
    setExpandLength(prev => prev + EXPAND_LENGTH);
  };

  var viewAll = () => {
    util.openEditor(props.text);
  };

  var text = props.text;
  var len = (text && text.length) || 0;
  var style = props.wStyle;
  if (len < 2100) {
    return <span style={style}>{text}</span>;
  }
  var currentExpandLength = expandLength;
  var isCollapse = currentExpandLength >= len;
  var viewAllFlag = !isCollapse && currentExpandLength > MAX_LENGTH;
  return (
    <span style={style}>
      {isCollapse ? text : text.substring(0, currentExpandLength) + '...'}
      {viewAllFlag ? (
        <button onClick={viewAll} className="w-expand-collapse">
          ViewAll
        </button>
      ) : isCollapse ? undefined : (
        <button onClick={onExpand} className="w-expand-collapse">
          Expand
        </button>
      )}
      {currentExpandLength > MIN_LENGTH ? (
        <button onClick={onCollapse} className="w-expand-collapse">
          Collapse
        </button>
      ) : undefined}
    </span>
  );
};

module.exports = ExpandCollapse;