var React = require('react');
var Empty = (props) => {
  return (
    <div className={'box fill w-empty-data' + (props.hide ? ' hide' : '')}>Empty</div>
  );
};

module.exports = Empty;
