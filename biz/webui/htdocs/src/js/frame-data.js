var React = require('react');
var $ = require('jquery');
var BtnGroup = require('./btn-group');
var JSONViewer = require('./json-viewer');
var Textarea = require('./textarea');
var FrameComposer = require('./frame-composer');
var util = require('./util');
var Properties = require('./properties');


function findActive(btn) {
  return btn.active;
}

var BTNS = [
  { name: 'Overview' },
  { name: 'TextView' },
  { name: 'JSONView' },
  { name: 'HexView' },
  { name: 'Composer', icon: 'send' }
];

function FrameClient(props) {
  var _React$useState = React.useState({
        btns: BTNS,
        btn: null
      }),
      state = _React$useState[0],
      setState = _React$useState[1];

  var stateRef = React.useRef(state);
  stateRef.current = state;
  var tabsWrapRef = React.useRef(null);

  function selectBtn(btn) {
    btn.active = true;
    stateRef.current.btn = btn;
  }

  function showTab(i) {
    var btns = stateRef.current.btns;
    btns.forEach(function (btn) {
      btn.active = false;
    });
    selectBtn(btns[i]);
    setState(function (prev) { return Object.assign({}, prev); });
  }

  function onClickBtn(btn) {
    selectBtn(btn);
    setState(function (prev) { return Object.assign({}, prev); });
  }

  React.useEffect(function () {
    var framesCtx = props.framesCtx;
    framesCtx.on('composeFrame', function (e, frame) {
      if (frame) {
        showTab(4);
        setTimeout(function () {
          if (tabsWrapRef.current) {
            util.shakeElem($(tabsWrapRef.current).find('button[data-name="Composer"]'));
          }
        }, 100);
      }
    });
    framesCtx.on('toggleFramesInspectors', function () {
      var btn = stateRef.current.btn;
      var btns = stateRef.current.btns;
      btns.forEach(function (b) {
        b.active = false;
      });
      if (!btn || btn === btns[0]) {
        onClickBtn(btns[1]);
      } else if (btn === btns[1]) {
        onClickBtn(btns[2]);
      } else if (btn === btns[2]) {
        onClickBtn(btns[3]);
      } else {
        onClickBtn(btns[0]);
      }
    });
  }, []);

  function onDragEnter(e) {
    if (e.dataTransfer.types.indexOf('framedataid') != -1) {
      showTab(4);
      e.preventDefault();
    }
  }

  function onDrop(e) {
    var id = e.dataTransfer.getData('frameDataId');
    id && props.framesCtx.trigger('composeFrameId', id);
  }

  var btns = state.btns;
  var btn = state.btn;
  if (btns.indexOf(btn) === -1) {
    btn = util.findArray(btns, findActive) || btns[0];
    selectBtn(btn);
  }
  var frame = props.frame;
  var text, json, bin, base64, overview;
  if (frame) {
    if (!frame.closed) {
      var len = frame.length;
      overview = {
        Date: util.toLocaleString(new Date(parseInt(frame.frameId, 10))),
        Path: frame.isClient ? 'Client -> Server' : 'Server -> Client',
        Opcode: frame.opcode,
        Type: frame.opcode == 1 ? 'Text' : 'Binary',
        Compressed: frame.compressed ? 'Yes' : 'No',
        Mask: frame.mask ? 'Yes' : 'No',
        Length: len >= 0 ? util.formatSize(len, frame.unzipLen) : ''
      };
    } else {
      overview = {
        Date: util.toLocaleString(new Date(parseInt(frame.frameId, 10)))
      };
    }
    text = util.getBody(frame, true);
    bin = util.getHex(frame);
    json = util.getJson(frame, true);
    base64 = frame.base64;
  }
  base64 = base64 || '';
  return (
    <div
      className={
        'fill v-box w-frames-data' +
        (props.hide ? ' hide' : '')
      }
      onDragEnter={onDragEnter}
      onDrop={onDrop}
    >
      <div ref={tabsWrapRef}>
        <BtnGroup onClick={onClickBtn} btns={state.btns} />
      </div>
      <Properties modal={overview} hide={btn.name !== 'Overview'} />
      <Textarea
        className="fill"
        base64={base64}
        value={text}
        hide={btn.name !== 'TextView'}
      />
      <JSONViewer data={json} hide={btn.name !== 'JSONView'} />
      <Textarea
        className="fill n-monospace"
        isHexView="1"
        base64={base64}
        value={bin}
        hide={btn.name !== 'HexView'}
      />
      <FrameComposer framesCtx={props.framesCtx} data={props.data} hide={btn.name !== 'Composer'} />
    </div>
  );
}

module.exports = FrameClient;
