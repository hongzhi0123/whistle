var React = require('react');
var dataCenter = require('./data-center');
var util = require('./util');
var message = require('./message');
var storage = require('./storage');
var win = require('./win');
var Icon = require('./icon');

var MAX_FILE_SIZE = 1024 * 1025;
var MAX_LENGTH = 1024 * 64;

var FrameComposer = React.memo(function FrameComposer(props) {
  var _React$useState = React.useState({
    isHexText: !!storage.get('showHexTextFrame'),
    isCRLF: !!storage.get('useCRLFrame'),
    text: String(storage.get('composeFrameData') || ''),
    sendTimer: null
  }),
      state = _React$useState[0],
      setState = _React$useState[1];

  var textareaRef = React.useRef(null);
  var uploadDataRef = React.useRef(null);
  var uploadDataFormRef = React.useRef(null);
  var targetRef = React.useRef({ target: null, dataType: null });

  React.useEffect(function() {
    var framesCtx = props.framesCtx;
    
    framesCtx.on('composeFrame', function (e, frame) {
      if (frame) {
        var body;
        setState(function(prev) {
          if (prev.isHexText) {
            body = util.getHexText(util.getHex(frame));
          } else {
            body = util.getBody(frame, true);
          }
          return Object.assign({}, prev, { text: body });
        });
        setTimeout(function() {
          textareaRef.current && textareaRef.current.focus();
        }, 60);
      }
    });

    framesCtx.on('replayFrame', function (e, frame) {
      if (!frame) {
        return;
      }
      framesCtx.trigger('enableRecordFrame');
      send({
        target: frame.isClient ? 'server' : 'client',
        type: frame.opcode == 1 ? 'text' : 'bin',
        base64: frame.base64
      }, function () {
        framesCtx.trigger('autoRefreshFrames');
      });
    });
  }, [props.framesCtx]);

  function uploadTextToServer() {
    targetRef.current = { target: 'server', dataType: 'text' };
    uploadDataRef.current && uploadDataRef.current.click();
  }

  function uploadBinToServer() {
    targetRef.current = { target: 'server', dataType: 'bin' };
    uploadDataRef.current && uploadDataRef.current.click();
  }

  function uploadTextToClient() {
    targetRef.current = { target: 'client', dataType: 'text' };
    uploadDataRef.current && uploadDataRef.current.click();
  }

  function uploadBinToClient() {
    targetRef.current = { target: 'client', dataType: 'bin' };
    uploadDataRef.current && uploadDataRef.current.click();
  }

  function onFormChange() {
    var file = new FormData(uploadDataFormRef.current).get('uploadData');
    if (file.size > MAX_FILE_SIZE) {
      return win.alert('Maximum file size: 1MB');
    }
    var params = {
      target: targetRef.current.target,
      type: targetRef.current.dataType
    };
    util.readFileAsBase64(file, function (base64) {
      params.base64 = base64;
      send(params);
      uploadDataRef.current.value = '';
    });
  }

  function send(params, cb) {
    var data = props.data;
    if (!data) {
      return;
    }
    params.reqId = data.id;
    props.framesCtx.trigger('enableRecordFrame');
    dataCenter.socket.send(params, function (data, xhr) {
      if (!data) {
        return util.showSystemError(xhr);
      }
      if (data.ec !== 0) {
        return message.error('Server temporarily unavailable. Please try again shortly');
      }
      cb && cb();
    });
  }

  function onSend(e) {
    var value = state.text;
    if (!value || state.sendTimer) {
      return;
    }
    var target = e.target;
    var base64;
    if (state.isHexText) {
      base64 = util.getBase64FromHexText(value);
      value = undefined;
    } else if (state.isCRLF) {
      value = value.replace(/\r\n|\r|\n/g, '\r\n');
    }
    var params = {
      type: target.nodeName === 'A' ? 'bin' : 'text',
      target: target.getAttribute('data-target') ? 'server' : 'client',
      text: value,
      base64: base64
    };
    var timer = setTimeout(function () {
      setState(function(prev) { return Object.assign({}, prev, { sendTimer: null }); });
    }, 5000);
    setState(function(prev) { return Object.assign({}, prev, { sendTimer: timer }); });
    send(params, function () {
      clearTimeout(timer);
      props.framesCtx.trigger('autoRefreshFrames');
      setState(function(prev) { return Object.assign({}, prev, { sendTimer: null }); });
    });
  }

  function format() {
    var data = util.parseRawJson(state.text);
    if (data) {
      setState(function(prev) { return Object.assign({}, prev, { text: JSON.stringify(data, null, '  ') }); });
    }
  }

  function onFormat(e) {
    util.handleFormat(e, format);
    util.handleTab(e);
  }

  function setTextarea(text) {
    setState(function(prev) { return Object.assign({}, prev, { text: text }); });
    clearTimeout(state.timer);
    setTimeout(function () {
      storage.set('composeFrameData', text);
    }, 600);
  }

  function onTextareaChange(e) {
    setTextarea(e.target.value);
  }

  function preventDefault(e) {
    e.preventDefault();
  }

  function onTypeChange(e) {
    var isHexText = e.target.checked;
    storage.set('showHexTextFrame', isHexText ? 1 : '');
    setState(function(prev) { return Object.assign({}, prev, { isHexText: isHexText }); });
  }

  function onCRLFChange(e) {
    var isCRLF = e.target.checked;
    storage.set('useCRLFrame', isCRLF ? 1 : '');
    setState(function(prev) { return Object.assign({}, prev, { isCRLF: isCRLF }); });
  }

  var data = props.data || '';
  util.socketIsClosed(data);
  var text = state.text || '';
  var isHexText = state.isHexText;
  var isCRLF = state.isCRLF;
  var closed = data.closed;
  var isHttps = data.isHttps;
  var leftStyle = isHttps ? { left: 0 } : undefined;
  var displayStyle = isHttps ? { display: 'none' } : undefined;
  var tips = closed ? 'The connection is closed' : undefined;
  var disabled = closed || state.sendTimer;

  return (
    <div
      className={
        'fill v-box w-frames-com' +
        (props.hide ? ' hide' : '')
      }
    >
      <div className="w-frames-com-action">
        <label
          className={
            'w-frames-hex-data' + (isHexText ? ' w-frames-checked' : '')
          }
        >
          <input
            checked={isHexText}
            onChange={onTypeChange}
            type="checkbox"
          />
          HexText
        </label>
        <label
          className={
            'w-frames-crlf' +
            (isHexText ? ' hide' : '') +
            (isCRLF ? ' w-frames-checked' : '')
          }
        >
          <input
            checked={isCRLF}
            onChangeCapture={onCRLFChange}
            type="checkbox"
          />
          \r\n
        </label>
        <div className="btn-group">
          <button
            disabled={disabled}
            title={tips}
            onMouseDown={preventDefault}
            onClick={onSend}
            type="button"
            className="btn btn-secondary btn-sm"
          >
            <Icon name="arrow-left" />
            Send To Client
          </button>
          <button
            disabled={disabled}
            title={tips}
            type="button"
            className="btn btn-secondary dropdown-toggle"
            data-bs-toggle="dropdown"
            aria-haspopup="true"
            aria-expanded="false"
          />
          <ul
            style={leftStyle}
            className={'dropdown-menu' + (closed ? ' hide' : '')}
          >
            <li style={displayStyle}>
              <a onClick={onSend}>Send Binary Data</a>
            </li>
            <li>
              <a onClick={uploadTextToClient}>
                {isHttps ? 'Upload ' : 'Upload Text Data'}
              </a>
            </li>
            <li style={displayStyle}>
              <a onClick={uploadBinToClient}>Upload Binary Data</a>
            </li>
          </ul>
        </div>
        <div className="btn-group">
          <button
            disabled={disabled}
            title={tips}
            onMouseDown={preventDefault}
            data-target="server"
            onClick={onSend}
            type="button"
            className="btn btn-secondary btn-sm"
          >
            <Icon name="arrow-right" />
            Send To Server
          </button>
          <button
            disabled={disabled}
            title={tips}
            type="button"
            className="btn btn-secondary dropdown-toggle"
            data-bs-toggle="dropdown"
            aria-haspopup="true"
            aria-expanded="false"
          />
          <ul
            style={leftStyle}
            className={'dropdown-menu' + (closed ? ' hide' : '')}
          >
            <li style={displayStyle}>
              <a data-target="server" onClick={onSend}>
                Send Binary Data
              </a>
            </li>
            <li>
              <a onClick={uploadTextToServer}>
                {isHttps ? 'Upload ' : 'Upload Text Data'}
              </a>
            </li>
            <li style={displayStyle}>
              <a onClick={uploadBinToServer}>Upload Binary Data</a>
            </li>
          </ul>
        </div>
        <button
          type="button"
          title="Format"
          onClick={format}
          className="btn btn-secondary w-format-json-btn"
        >
          Format
        </button>
      </div>
      <textarea
        ref={textareaRef}
        style={{ fontFamily: isHexText ? 'monospace' : undefined }}
        maxLength={MAX_LENGTH}
        value={text}
        onKeyDown={onFormat}
        onChange={onTextareaChange}
        placeholder={'Enter ' + (isHexText ? 'hex ' : '') + 'text'}
        className="fill"
      />
      <form
        ref={uploadDataFormRef}
        method="post"
        encType="multipart/form-data"
        style={{ display: 'none' }}
      >
        <input
          ref={uploadDataRef}
          onChange={onFormChange}
          type="file"
          name="uploadData"
        />
      </form>
    </div>
  );
});

module.exports = FrameComposer;
