var React = require('react');
var ReactDOM = require('react-dom');
var util = require('./util');
var QRCodeDialog = require('./qrcode-dialog');
var TextDialog = require('./text-dialog');
var storage = require('./storage');
var win = require('./win');
var events = require('./events');
var Icon = require('./icon');

var URL_RE = /^(?:(?:[\w.-]+:)?\/\/)?([\w.-]+)/i;
var NOT_EMPTY_RE = /[^\s]/;
var MAX_QRCODE_LEN = 2048;
var MAX_JSON_LEN = 32768;
var MAX_SAVE_LEN = 5120;
var MAX_TEXT_LEN = 5120;
var MAX_IMAGE_SIZE = 1024 * 1024 * 3;

var ToolBox = React.memo(function ToolBox(props) {
  var _React$useState = React.useState({
    qrcodeValue: util.toString(storage.get('qrcodeValue')).substring(0, MAX_QRCODE_LEN),
    jsonValue: util.toString(storage.get('jsonValue')).substring(0, MAX_SAVE_LEN),
    codecText: util.toString(storage.get('codecText')).substring(0, MAX_TEXT_LEN),
    domainValue: ''
  }),
      state = _React$useState[0],
      setState = _React$useState[1];

  var qrcodeDialogRef = React.useRef(null);
  var textDialogRef = React.useRef(null);
  var uploadFileRef = React.useRef(null);
  var uploadFileFormRef = React.useRef(null);

  function saveQRCodeValue(value) {
    clearTimeout(state.qrcodeTimer);
    setTimeout(function() {
      storage.set('qrcodeValue', value);
    }, 1000);
  }

  function saveJSONValue(value) {
    if (value.length <= MAX_SAVE_LEN) {
      storage.set('jsonValue', value);
    }
  }

  function saveCodecText(value) {
    if (value.length <= MAX_TEXT_LEN) {
      storage.set('codecText', value);
    }
  }

  function onJSONChange(e) {
    var value = e.target.value;
    setState(function(prev) { return Object.assign({}, prev, { jsonValue: value }); });
    saveJSONValue(value);
  }

  function onFormat(e) {
    util.handleFormat(e, formatJSON);
    util.handleTab(e);
  }

  function onCodecChange(e) {
    var value = e.target.value;
    setState(function(prev) { return Object.assign({}, prev, { codecText: value }); });
    saveCodecText(value);
  }

  function generageQRCode() {
    qrcodeDialogRef.current && qrcodeDialogRef.current.show(state.qrcodeValue);
  }

  function parseJSON() {
    events.trigger('showJsonViewDialog', state.jsonValue);
  }

  function formatJSON() {
    var value = state.jsonValue;
    value = value && util.parseRawJson(value);
    if (!value) {
      return;
    }
    var formatted = JSON.stringify(value, null, '  ');
    setState(function(prev) { return Object.assign({}, prev, { jsonValue: formatted }); });
    saveJSONValue(formatted);
  }

  function encode() {
    try {
      var value = util.toBase64(state.codecText);
      textDialogRef.current && textDialogRef.current.show(value);
    } catch (e) {
      win.alert(e.message);
    }
  }

  function decode() {
    try {
      var value = util.decodeBase64(state.codecText).text;
      textDialogRef.current && textDialogRef.current.show(value);
    } catch (e) {
      win.alert(e.message);
    }
  }

  function uploadFile() {
    uploadFileRef.current && uploadFileRef.current.click();
  }

  function readFile() {
    var file = new FormData(uploadFileFormRef.current).get('file');
    if (!(file.size <= MAX_IMAGE_SIZE)) {
      return win.alert('Maximum file size: 3MB');
    }
    var type = 'data:' + file.type + ';base64,';
    var self = this;
    util.readFileAsBase64(file, function (base64) {
      uploadFileRef.current.value = '';
      textDialogRef.current && textDialogRef.current.show(type + base64, base64, file.name);
    });
  }

  function onQRCodeChange(e) {
    var value = e.target.value;
    setState(function(prev) { return Object.assign({}, prev, { qrcodeValue: value }); });
    saveQRCodeValue(value);
  }

  function onDomainChange(e) {
    setState(function(prev) { return Object.assign({}, prev, { domainValue: e.target.value }); });
  }

  function generateCert() {
    window.open(
      'cgi-bin/create-cert?domain=' + encodeURIComponent(state.domainValue),
      'downloadTargetFrame'
    );
  }

  var qrcodeValue = state.qrcodeValue;
  var jsonValue = state.jsonValue;
  var domainValue = state.domainValue;
  var codecText = state.codecText;
  var emptyJson = !NOT_EMPTY_RE.test(jsonValue);
  var emptyCodec = !NOT_EMPTY_RE.test(codecText);

  return (
    <div
      className={
        'fill v-box w-tool-box ' +
        (props.hide ? 'hide' : '')
      }
    >
      <div className="w-detail-inspectors-title">
        <Icon name="qrcode" />QRCode
        <button
          className="btn btn-primary"
          disabled={!NOT_EMPTY_RE.test(qrcodeValue)}
          onClick={generageQRCode}
        >
          Show
        </button>
      </div>
      <textarea
        onChange={onQRCodeChange}
        onKeyDown={util.handleTab}
        value={qrcodeValue}
        className="w-tool-box-ctn"
        maxLength={MAX_QRCODE_LEN}
        placeholder="Enter URL or text"
      />
      <div className="w-detail-inspectors-title">
        <Icon name="pencil" />JSON
        <button
          className="btn btn-primary"
          disabled={emptyJson}
          onClick={parseJSON}
          style={{marginLeft: 10}}
        >
          Inspect
        </button>
        <button
          className="btn btn-secondary"
          disabled={emptyJson}
          onClick={formatJSON}
        >
          Format
        </button>
      </div>
      <textarea
        onChange={onJSONChange}
        value={jsonValue}
        className="w-tool-box-ctn"
        maxLength={MAX_JSON_LEN}
        placeholder="Enter JSON text"
        onKeyDown={onFormat}
      />
      <div className="w-detail-inspectors-title" style={{ height: 20 }}>
        <Icon name="eye-close" />Base64
        <button
          className="btn btn-primary"
          style={{marginLeft: 10}}
          onClick={uploadFile}
        >
          Upload
        </button>
        <button
          className="btn btn-secondary"
          style={{marginLeft: 10}}
          disabled={emptyCodec}
          onClick={encode}
        >
          Encode
        </button>
        <button
          className="btn btn-secondary"
          disabled={emptyCodec}
          onClick={decode}
        >
          Decode
        </button>
      </div>
      <textarea
        onChange={onCodecChange}
        onKeyDown={util.handleTab}
        value={codecText}
        className="w-tool-box-ctn"
        maxLength={MAX_TEXT_LEN}
        placeholder="Enter text"
      />
      <div className="w-detail-inspectors-title">
        <Icon name="certificate" />Certificate
      </div>
      <div className="box w-generate-cert">
        <input
          className="fill"
          maxLength="256"
          placeholder="Enter certificate domain name"
          value={domainValue}
          onChange={onDomainChange}
        />
        <button
          className="btn btn-primary"
          disabled={!domainValue || !URL_RE.test(domainValue)}
          onClick={generateCert}
        >
          Download
        </button>
      </div>
      <QRCodeDialog ref={qrcodeDialogRef} />
      <TextDialog ref={textDialogRef} />
      <form
        ref={uploadFileFormRef}
        encType="multipart/form-data"
        style={{ display: 'none' }}
      >
        <input
          ref={uploadFileRef}
          onChange={readFile}
          name="file"
          type="file"
        />
      </form>
    </div>
  );
});

module.exports = ToolBox;
