var React = require('react');
var { useEffect, useRef } = require('react');
var ReactDOM = require('react-dom');
var util = require('./util');

var TextView = (props) => {
  var textareaRef = useRef(null);
  var curValueRef = useRef('');
  var timeoutRef = useRef(null);

  var updateValue = () => {
    var value = props.value || '';
    var textarea = textareaRef.current;
    if (props.hide) {
      textarea.value = '';
      curValueRef.current = '';
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      return;
    }
    if (value === curValueRef.current) {
      return;
    }
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    if (textarea.value === value) {
      return;
    }
    if (value.length < 10240) {
      textarea.value = value;
      curValueRef.current = value;
      return;
    }
    curValueRef.current = value;
    timeoutRef.current = setTimeout(function () {
      textarea.value = value;
    }, 360);
  };

  useEffect(() => {
    updateValue();
  });

  useEffect(() => {
    updateValue();
  }, [props.value, props.className, props.hide]);

  return (
    <textarea
      ref={textareaRef}
      onKeyDown={util.preventDefault}
      readOnly="readonly"
      className={props.className || ''}
    />
  );
};

module.exports = TextView;