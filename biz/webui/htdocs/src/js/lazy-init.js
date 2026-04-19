var React = require('react');
var { useRef } = React;
function LazyInit(props) {
  var inited = useRef(false);
  if (!props.inited && !inited.current) {
    return null;
  }
  inited.current = true;
  return props.children;
}

module.exports = LazyInit;
