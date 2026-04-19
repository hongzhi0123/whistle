require('../css/frames.css');
var React = require('react');
var util = require('./util');
var Divider = require('./divider');
var FrameList = require('./frame-list');
var FrameData = require('./frame-data');
var FrameModal = require('./frame-modal');
var dataCenter = require('./data-center');
var LazyInit = require('./lazy-init');
var $ = require('jquery');

var Frames = React.memo(function Frames(props) {
  var modalRef = React.useRef(new FrameModal());
  var framesCtxRef = React.useRef($({}));
  var frameListRef = React.useRef(null);

  React.useEffect(function() {
    dataCenter.on('framesUpdate', function () {
      // Force re-render by updating a trigger state if needed
      modalRef.current = modalRef.current; // Reference stays same, data changes
    });
  }, []);

  function onClickFrame(frame) {
    modalRef.current.setActive(frame);
  }

  function onUpdate() {
    // Trigger re-render if needed
  }

  function onDOMReady() {
    if (frameListRef.current) {
      frameListRef.current.autoRefresh();
    }
  }

  var modal = modalRef.current;
  var framesCtx = framesCtxRef.current;
  var frames = modal.reset(props.frames);
  var reqData = props.data || '';
  var curFrame = modal.getActive();
  var hide = !frames || props.hide;
  if (curFrame && curFrame.hide) {
    curFrame = null;
  }
  return (
    <div
      className={
        'fill v-box w-frames' + (props.hide ? ' hide' : '')
      }
    >
      <LazyInit inited={!hide}>
        <Divider
          hide={hide}
          vertical="true"
          rightWidth="250"
          onDOMReady={onDOMReady}
        >
          <FrameList
            ref={frameListRef}
            framesCtx={framesCtx}
            reqData={reqData}
            modal={modal}
            onUpdate={onUpdate}
            onClickFrame={onClickFrame}
          />
          <FrameData framesCtx={framesCtx} data={reqData} frame={curFrame} />
        </Divider>
      </LazyInit>
      <div className={'w-no-frames' + (frames ? ' hide' : '')}>No Frames</div>
    </div>
  );
});

module.exports = Frames;
