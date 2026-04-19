var React = require('react');
var Divider = require('./divider');
var ReqDetail = require('./req-detail');
var ResDetail = require('./res-detail');
var util = require('./util');
var Icon = require('./icon');

var Inspector = React.memo((props) => {
  var modal = props.modal;
  var endTime = modal && (modal.endTime || modal.lost);
  
  return (
    <Divider vertical="true" hide={props.hide}>
      <div className="fill v-box">
        <ReqDetail modal={modal} />
      </div>
      <div className="fill v-box">
        <div className="w-detail-inspectors-title w-detail-inspectors-res">
          <Icon name="arrow-left" />Response
        </div>
        <ResDetail modal={modal} />
      </div>
    </Divider>
  );
}, (prevProps, nextProps) => {
  var prevHide = util.getBool(prevProps.hide);
  var nextHide = util.getBool(nextProps.hide);
  if (prevHide != nextHide) {
    return false; // should update
  }
  if (prevHide) {
    return true; // should not update
  }
  var prevModal = prevProps.modal;
  var nextModal = nextProps.modal;
  if (!prevModal || prevModal !== nextModal) {
    return false; // should update
  }
  // For the original logic involving refs which aren't available in functional components,
  // we'll simplify the comparison as the ref access wouldn't work the same way
  return true; // Simplified logic since refs don't work the same way in functional components
});

module.exports = Inspector;