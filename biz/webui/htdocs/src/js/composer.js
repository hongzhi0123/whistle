require('../css/composer.css');
var React = require('react');
var $ = require('jquery');
var dataCenter = require('./data-center');
var util = require('./util');
var events = require('./events');
var storage = require('./storage');
var Divider = require('./divider');
var ResDetail = require('./res-detail');
var Properties = require('./properties');
var PropsEditor = require('./props-editor');
var message = require('./message');
var ContextMenu = require('./context-menu');
var CookiesDialog = require('./cookies-dialog');
var Dialog = require('./dialog');
var win = require('./win');
var HistoryData = require('./history-data');
var LazyInit = require('./lazy-init');
var Frames = require('./frames');
var Icon = require('./icon');
var CloseBtn = require('./close-btn');
var ViewInspector = require('./view-inspector');

var METHODS = [
  'GET','POST','PUT','HEAD','TRACE','DELETE','SEARCH','QUERY','CONNECT',
  'UPGRADE','WEBSOCKET','PROPFIND','PROPPATCH','MKCOL','COPY','MOVE',
  'LOCK','UNLOCK','OPTIONS','PURGE','ACL','BIND','CHECKOUT','LINK',
  'M-SEARCH','MERGE','MKACTIVITY','MKCALENDAR','NOTIFY','PATCH','PRI',
  'REBIND','REPORT','SOURCE','SUBSCRIBE','UNBIND','UNLINK','UNSUBSCRIBE'
];
var SEND_CTX_MENU = [
  { name: 'Send Body Via File', action: 'file' },
  { name: 'Replay Times' },
  { name: 'Show History', action: 'history' },
  { name: 'Service', list: [
    { name: 'Create API Test', action: 'createApiTest' },
    { name: 'Copy As Script', action: 'copyAsScript' },
    { name: 'Share Via URL', action: 'Export' }
  ]}
];
var MAX_FILE_SIZE = 1024 * 1024 * 20;
var MAX_RES_SIZE = 1024 * 1024 * 3;
var TYPES = { form: 'application/x-www-form-urlencoded', upload: 'multipart/form-data', text: 'text/plain', json: 'application/json', custom: '' };
var TIPS = 'Requests cannot bring rules in strict mode';
var TYPE_CONF_RE = /;.+$/;
var WS_RE = /^wss?:\/\//i;
var WS_CONN_RE = /^\s*connection\s*:\s*upgrade\s*$/im;
var WS_UPG_RE = /^\s*upgrade\s*:\s*websocket\s*$/im;
var REV_TYPES = {};
var MAX_HEADERS_SIZE = 1024 * 128;
var MAX_BODY_SIZE = 1024 * 256;
var MAX_UPLOAD_SIZE = MAX_BODY_SIZE * 2;
var MAX_COUNT = 64;
var MAX_REPEAT_TIMES = 100;
var RULES_HEADER = 'x-whistle-rule-value';
Object.keys(TYPES).forEach(function (name) { REV_TYPES[TYPES[name]] = name; });

var getTabClass = function (active) { return active ? 'w-tab-btn w-active' : 'w-tab-btn'; };

function getString(str, len) {
  if (typeof str !== 'string') return '';
  len = len || MAX_BODY_SIZE;
  return str.length > len ? str.substring(0, len) : str;
}

function hasReqBody(method, url, headers) {
  if (method === 'CONNECT' || util.hasRequestBody(method) || WS_RE.test(url)) return true;
  return headers && WS_CONN_RE.test(headers) && WS_UPG_RE.test(headers);
}

function hexToStr(str) { return util.base64Decode(util.getBase64FromHexText(str)); }
function strToHex(str) { return util.getHexText(util.getHexFromBase64(util.toBase64(str))); }

function getType(headers) {
  var keys = Object.keys(headers); var type;
  for (var i = 0, len = keys.length; i < len; i++) {
    var name = keys[i];
    if (name.toLowerCase() === 'content-type') {
      if (type) return 'custom';
      var value = headers[name];
      if (!value || typeof value !== 'string') return 'custom';
      value = value.split(';')[0].trim().toLowerCase();
      type = REV_TYPES[value] || 'custom';
    }
  }
  return type || 'custom';
}

function isUpload(headers) { return headers === 'upload' || getType(headers) === 'upload'; }
function escapeRules(rules) { return rules && encodeURIComponent(rules.join('\n')); }
function getUploadType(type, boundary) { return ((type || 'multipart/form-data') + '').replace(/;?\s*boundary=.*$/, '') + '; boundary=' + boundary; }
function getStatus(statusCode) { if (statusCode == 403) return 'forbidden'; if (statusCode && (!/^\d+$/.test(statusCode) || statusCode >= 400)) return 'error'; return ''; }
function replaceCRLF(body) { return body && body.replace(/\r\n|\r|\n/g, '\r\n'); }
function getComposerTime(composerTime) { if (!composerTime || !composerTime.endTime) return; var time = composerTime.endTime - composerTime.startTime; return time >= 1000 ? (time / 1000) + 's' : time + 'ms'; }

function parseInitialState() {
  var rules = storage.get('composerRules');
  var data = util.parseJSON(storage.get('composerData')) || {};
  var showPretty = storage.get('showPretty') == '1';
  var useH2 = storage.get('useH2InComposer') == '1';
  var disableComposerRules = storage.get('disableComposerRules') == '1';
  var method = data.method;
  var body = getString(data.body);
  if (body && body !== data.body) message.warn('Body content limited to 256KB (excess will be truncated)');
  var headers = util.parseHeaders(data.headers);
  var type = getType(headers);
  return {
    loading: true, repeatTimes: 1, historyData: [], disableBody: !!storage.get('disableComposerBody'),
    enableProxyRules: storage.get('composerProxyRules') !== '', url: data.url,
    method: METHODS.indexOf(method) === -1 ? 'GET' : method,
    headers: getString(data.headers, MAX_HEADERS_SIZE), body: body, tabName: 'Request',
    showPretty: showPretty, useH2: useH2, rules: typeof rules === 'string' ? rules : '',
    type: type, disableComposerRules: disableComposerRules,
    isHexText: !!storage.get('showHexTextBody'), isCRLF: !!storage.get('useCRLBody')
  };
}

var Composer = React.memo(function Composer(props) {
  var initialState = React.useMemo(function() { return parseInitialState(); }, []);
  var _React$useState = React.useState(initialState), state = _React$useState[0], setState = _React$useState[1];

  var urlRef = React.useRef(null);
  var methodRef = React.useRef(null);
  var headersRef = React.useRef(null);
  var bodyRef = React.useRef(null);
  var composerRulesRef = React.useRef(null);
  var prettyHeadersRef = React.useRef(null);
  var prettyBodyRef = React.useRef(null);
  var uploadBodyRef = React.useRef(null);
  var paramsEditorRef = React.useRef(null);
  var hintsRef = React.useRef(null);
  var contextMenuRef = React.useRef(null);
  var setRepeatTimesRef = React.useRef(null);
  var repeatTimesRef = React.useRef(null);
  var repeatBtnRef = React.useRef(null);
  var cookiesDialogRef = React.useRef(null);
  var readLocalFileRef = React.useRef(null);
  var readLocalFileFormRef = React.useRef(null);
  var rulesConRef = React.useRef(null);

  var historyUrlsRef = React.useRef([]);
  var hasBodyRef = React.useRef(false);
  var _preBodyRef = React.useRef(null);
  var _preHexRef = React.useRef(null);
  var _isCRLFRef = React.useRef(false);
  var _selectedItemRef = React.useRef(null);
  var _isReplayRef = React.useRef(false);
  var localFileBase64Ref = React.useRef(null);
  var _curDataIdRef = React.useRef(null);
  var _reqIndexRef = React.useRef(0);
  var _urlTimerRef = React.useRef(null);
  var composerTimerRef = React.useRef(null);
  var typeTimerRef = React.useRef(null);
  var rulesTimerRef = React.useRef(null);
  var comTimerRef = React.useRef(null);
  var _pendingRef = React.useRef(false);
  var _cacheCookiesRef = React.useRef(null);
  var uploadBodyDataRef = React.useRef(null);
  var resultRef = React.useRef(null);
  var hintElemRef = React.useRef(null);

  React.useEffect(function() {
    update(props.modal);
    if (uploadBodyRef.current && uploadBodyDataRef.current) uploadBodyRef.current.update(uploadBodyDataRef.current);
    hintElemRef.current = $(hintsRef.current);
    dataCenter.onTakeTimeChange = function(time) { setState(function(s) { return Object.assign({}, s, { composerTime: time }); }); };
    events.on('_setComposerData', function(_, data) { if (data) { events.trigger('showComposerTab'); onCompose(data); }});
    events.on('setComposer', onSetComposer);
    events.on('showFramesInComposer', function() { setState(function(s) { return Object.assign({}, s, { tabName: 'Frames' }); }); });
    events.on('updateStrictMode', function() { setState(function(s) { return Object.assign({}, s); }); });
    $(document).on('click mousedown', handleDocClick);
    events.trigger('composerDidMount');
    return function() {
      events.off('_setComposerData');
      events.off('setComposer', onSetComposer);
      events.off('showFramesInComposer');
      events.off('updateStrictMode');
      $(document).off('click mousedown', handleDocClick);
    };
  }, []);

  function handleDocClick(e) {
    var target = $(e.target);
    if (!(target.closest('.w-com-params').length || target.closest('.w-com-params-editor').length || target.closest('.w-com-dialog').length || target.closest('.w-win-dialog').length || target.closest('.w-ctx-menu').length)) hideParams();
    if (!(target.closest('.w-com-history-data').length || target.closest('.w-keep-history-data').length || target.closest('.w-replay-count-dialog').length || target.closest('.w-com-history-btn').length || target.closest('.w-copy-text-with-tips').length || target.closest('.w-ie-dialog').length || target.closest('.w-service-dialog').length)) hideHistory();
  }

  function update(item) {
    if (!item) return;
    var rulesHeaders = item.rulesHeaders;
    var rules = rulesHeaders && rulesHeaders[RULES_HEADER];
    if (rules) { rulesHeaders = $.extend({}, rulesHeaders); delete rulesHeaders[RULES_HEADER]; updateRules(rules); }
    var req = item.req;
    if (urlRef.current) urlRef.current.value = item.url;
    if (methodRef.current) methodRef.current.value = req.method;
    if (headersRef.current) headersRef.current.value = util.getOriginalReqHeaders(item, rulesHeaders);
    if (req.method === 'GET') { if (bodyRef.current) bodyRef.current.value = ''; }
    else { var body = state.isHexText ? util.getHexText(util.getHex(req)) : util.getBody(req); if (bodyRef.current) bodyRef.current.value = getString(body); }
    updatePrettyData();
    updateUploadForm(req);
  }

  function parseUploadModal(req) {
    var fields = util.parseUploadBody(req); var uploadModal = {};
    fields && fields.forEach(function (field) { var list = uploadModal[field.name]; if (list) list.push(field); else uploadModal[field.name] = [field]; });
    return uploadModal;
  }

  function updateUploadForm(req) { if (!isUpload(req.headers)) return false; if (uploadBodyRef.current) uploadBodyRef.current.update(parseUploadModal(req)); return true; }

  function updatePrettyData() {
    if (!state.showPretty || !headersRef.current || !bodyRef.current) return;
    if (prettyHeadersRef.current) prettyHeadersRef.current.update(util.parseHeaders(headersRef.current.value));
    var body = bodyRef.current.value;
    if (body && state.isHexText) body = hexToStr(body);
    if (prettyBodyRef.current) prettyBodyRef.current.update(util.parseQueryString(body, null, null, decodeURIComponent));
  }

  function onSetComposer() {
    if (state.pending || props.disabled) return;
    var activeItem = props.modal; if (!activeItem) return;
    setState(function(s) { return Object.assign({}, s, { reqData: activeItem }); });
    activeItem.frames && dataCenter.setComposerItem(activeItem);
    var body = util.getBody(activeItem.req);
    function doUpdate() {
      var headers = activeItem.req.headers;
      if (activeItem.h2Id) { headers = $.extend({}, headers); headers['x-whistle-alpn-protocol'] = activeItem.h2Id; activeItem = $.extend({}, activeItem); activeItem.req = $.extend({}, activeItem.req); activeItem.req.headers = headers; }
      var newState = { useH2: activeItem.useH2, url: activeItem.url, headers: headers, result: activeItem, type: getType(headers), method: activeItem.req.method, tabName: 'Request' };
      var body = util.getBody(activeItem.req);
      if (body) { newState.disableBody = false; if (body.indexOf('\n') !== -1) newState.isCRLF = body.indexOf('\r\n') !== -1; }
      storage.set('useCRLBody', newState.isCRLF ? 1 : '');
      setState(function(s) { return Object.assign({}, s, newState); });
      update(activeItem);
      onComposerChange(true);
      storage.set('useH2InComposer', activeItem.useH2 ? 1 : '');
    }
    if (body.length > MAX_BODY_SIZE) win.confirm('Request body exceeds limit and will be truncated. Continue?', function(allow) { if (allow) doUpdate(); });
    else doUpdate();
  }

  function getComposerData() {
    var method = methodRef.current && methodRef.current.value || state.method || 'GET';
    var url = urlRef.current && urlRef.current.value.trim() || '';
    var headers = headersRef.current && headersRef.current.value || '';
    return { url: url, headers: headers, method: method === '+ Custom' ? method : state.method, useH2: state.useH2 ? 1 : '', body: replaceCRLF(bodyRef.current && bodyRef.current.value || '') };
  }

  function saveComposer() {
    var data = getComposerData();
    storage.set('composerData', JSON.stringify(data));
    var hasBody = hasReqBody(data.method, data.url, data.headers);
    if (hasBodyRef.current != hasBody) { hasBodyRef.current = hasBody; setState(function(s) { return Object.assign({}, s); }); }
    return data;
  }

  function updateRules(rules) {
    if (Array.isArray(rules)) rules = rules.join('\n');
    if (rules && typeof rules === 'string') {
      rules = util.decodeURIComponentSafe(rules);
      if (composerRulesRef.current) composerRulesRef.current.value = rules;
      setState(function(s) { return Object.assign({}, s, { rules: rules }); });
      onRulesChange();
      setRulesDisable(false);
    }
  }

  function onCompose(item) {
    if (!item) return;
    setState(function(s) { return Object.assign({}, s, { tabName: 'Request' }); });
    resultRef.current = null;
    var isHexText = !!item.isHexText;
    var headers = item.headers;
    var rules = [];
    if (util.notEStr(item.rules)) rules.push(item.rules);
    var req = { headers: {}, base64: item.base64 };
    handleFrames();
    if (util.notEStr(headers)) {
      headers = headers.trim().split(/[\r\n]+/).filter(function(line) {
        line = line.trim(); var index = line.indexOf(':'); var key = line, value;
        if (index !== -1) { key = line.substring(0, index); value = line.substring(index + 1).trim(); }
        key = key.toLowerCase(); req.headers[key] = value;
        if (key === RULES_HEADER) { value && rules.push(value); return false; }
        return true;
      }).join('\r\n');
    }
    if (rules.length) updateRules(rules.join('\n'));
    if (util.isString(item.url)) { if (urlRef.current) urlRef.current.value = item.url; }
    if (util.isString(item.method)) { if (methodRef.current) methodRef.current.value = item.method; }
    if (util.isString(headers)) { if (headersRef.current) headersRef.current.value = headers; }
    if (!isHexText && !item.body && item.base64) isHexText = true;
    var body = isHexText && item.base64 ? util.getHexText(util.getHexFromBase64(item.base64)) : util.getText(item.body) || '';
    if (!updateUploadForm(req)) { if (bodyRef.current) bodyRef.current.value = body; }
    setState(function(s) { return Object.assign({}, s, {
      tabName: 'Request', result: '', isHexText: isHexText, useH2: item.useH2,
      disableBody: item.disableBody != null ? !!item.disableBody : body ? false : s.disableBody,
      isCRLF: item.isCRLF != null ? !!item.isCRLF : s.isCRLF,
      enableProxyRules: item.enableProxyRules != null ? !!item.enableProxyRules : s.enableProxyRules
    }); });
    if (item.disableComposerRules != null) setRulesDisable(item.disableComposerRules);
    onComposerChange(true);
    storage.set('disableComposerBody', state.disableBody ? 1 : '');
    storage.set('useH2InComposer', item.useH2 ? 1 : '');
    storage.set('showHexTextBody', isHexText ? 1 : '');
    storage.set('useCRLBody', state.isCRLF ? 1 : '');
    storage.set('composerProxyRules', state.enableProxyRules ? 1 : '');
  }

  function handleFrames(res) {
    var headers = res && res.headers;
    var id = headers && headers['x-whistle-req-id'];
    var isFrames = headers && headers['x-whistle-frames-mode'] === '1';
    dataCenter.curComposerReqId = id;
    if (!id || !isFrames) { dataCenter.setComposerItem(); setState(function(s) { return Object.assign({}, s, { reqData: null }); }); return; }
    var reqData = { id: id, frames: [] };
    dataCenter.setComposerItem(reqData);
    setState(function(s) { return Object.assign({}, s, { reqData: reqData }); });
    return true;
  }

  function sendRequest(params) {
    var index = (_reqIndexRef.current || 0) + 1;
    _reqIndexRef.current = index;
    if (params.needResponse) {
      clearTimeout(comTimerRef.current);
      comTimerRef.current = setTimeout(function() { setState(function(s) { return Object.assign({}, s, { pending: false }); }); }, 5000);
    }
    events.trigger('enableRecord');
    handleFrames();
    dataCenter.composeInner(params, function(data, xhr, em) {
      if (!params.needResponse || _reqIndexRef.current !== index) return;
      clearTimeout(comTimerRef.current);
      var newState = { pending: false, tabName: 'Response' };
      var res = data && data.res;
      if (handleFrames(res)) { data.frames = []; data.inComposer = true; }
      var reqId;
      handleBody(res);
      if (!data || data.ec !== 0) {
        var status = xhr && xhr.status;
        if (status) { em = status; util.showSystemError(xhr); }
        else if (!em || typeof em !== 'string' || em === 'error') em = 'Please check the proxy settings or whether whistle has been started';
        newState.result = { url: params.url, req: '', res: { statusCode: em } };
      } else {
        if (res) {
          reqId = res.headers && res.headers['x-whistle-req-id'];
          res.rawHeaders = dataCenter.getRawHeaders(res.headers, res.rawHeaderNames);
          res.rawTrailers = dataCenter.getRawHeaders(res.trailers, res.rawTrailerNames);
        } else { data.res = { statusCode: 200 }; }
        data.url = params.url; data.req = ''; newState.result = data;
      }
      newState.reqId = reqId;
      setState(function(s) { return Object.assign({}, s, newState); });
    });
    params.date = Date.now(); params.body = params.body || '';
    if (params.needResponse) addHistory(params);
    events.trigger('autoRefreshNetwork');
    setState(function(s) { return Object.assign({}, s, { result: '', pending: params.needResponse, composerTime: null }); });
  }

  function handleBody(res) {
    var reqId = res && res.reqId;
    var preReqId = _curDataIdRef.current;
    if (preReqId) dataCenter.offComposeData(preReqId);
    _curDataIdRef.current = reqId;
    if (!reqId) return;
    var body;
    dataCenter.onComposeData(reqId, function(base64) {
      if (!base64) return;
      var result = resultRef.current;
      var res = result && result.res;
      if (res) {
        body = util.joinBase64(body, base64);
        var data = {};
        Object.keys(res).forEach(function(key) { data[key] = res[key]; });
        data.base64 = body; result.res = data;
        setState(function(s) { return Object.assign({}, s); });
      }
      if (body && body.length > MAX_RES_SIZE) dataCenter.offComposeData(reqId);
    });
  }

  function execute(e, times) {
    times = times > 0 ? Math.min(MAX_REPEAT_TIMES, times) : undefined;
    if (e && !times && e.target.nodeName === 'INPUT' && e.keyCode !== 13) return;
    if (e && e.shiftKey) return showRepeatTimes();
    var url = urlRef.current && urlRef.current.value.trim();
    if (!url || state.pending) return;
    onComposerChange();
    setState(function(s) { return Object.assign({}, s, { tabName: 'Request' }); });
    var disableComposerRules = dataCenter.isStrictMode() || state.disableComposerRules;
    var rules = disableComposerRules ? null : state.rules;
    var headersStr = headersRef.current && headersRef.current.value || '';
    var headers = headersStr;
    if (typeof rules === 'string' && (rules = rules.trim())) {
      var obj = util.parseJSON(headers); var result = []; var customRules; rules = [rules];
      if (obj) {
        Object.keys(obj).forEach(function(key) {
          if (key.toLowerCase() === RULES_HEADER) {
            var value = obj[key];
            try { value = typeof value === 'string' ? decodeURIComponent(value) : ''; } catch (e) {}
            value && rules.push(value); delete obj[key];
          }
        });
        customRules = escapeRules(rules);
        if (customRules) obj[RULES_HEADER] = customRules;
        headers = JSON.stringify(obj);
      } else {
        headers.split(/\r\n|\r|\n/).forEach(function(line) {
          var index = line.indexOf(': '); if (index === -1) index = line.indexOf(':');
          var key = index === -1 ? line : line.substring(0, index); key = key.toLowerCase();
          if (key === RULES_HEADER) {
            var value = line.substring(index + 1).trim();
            try { value = decodeURIComponent(value); } catch (e) {}
            rules.push(value);
          } else { result.push(line); }
        });
        customRules = escapeRules(rules);
        if (customRules) result.push(RULES_HEADER + ': ' + customRules);
        headers = result.join('\n');
      }
    }
    var method = methodRef.current && methodRef.current.value || state.method || 'GET';
    var body, base64, isHexText;
    if (localFileBase64Ref.current != null) {
      if (hasReqBody(method, url, headersStr)) base64 = localFileBase64Ref.current;
      localFileBase64Ref.current = null;
    } else if (!state.disableBody && hasReqBody(method, url, headersStr)) {
      if (state.type === 'upload') {
        var uploadData = util.getMultiBody(uploadBodyRef.current && uploadBodyRef.current.getFields());
        var boundary = uploadData.boundary, ctnLen = uploadData.length; base64 = uploadData.base64;
        var obj2 = util.parseJSON(headers), type;
        if (obj2) {
          Object.keys(obj2).forEach(function(key) {
            key = key.toLowerCase();
            if (key === 'content-type') { type = type || obj2[key]; delete obj2[key]; }
            else if (key === 'content-length') delete obj2[key];
          });
          obj2['Content-Type'] = getUploadType(type, boundary); obj2['Content-Length'] = ctnLen; headers = JSON.stringify(obj2);
        } else {
          var list = [];
          headers.split(/\r\n|\r|\n/).forEach(function(line) {
            var index = line.indexOf(': '); if (index === -1) index = line.indexOf(':');
            var key = index === -1 ? line : line.substring(0, index); key = key.toLowerCase();
            if (key === 'content-type') type = type || line.substring(index + 1).trim();
            else if (key !== 'content-length') list.push(line);
          });
          list.push('Content-Type: ' + getUploadType(type, boundary)); list.push('Content-Length: ' + ctnLen); headers = list.join('\n');
        }
      } else {
        body = bodyRef.current && bodyRef.current.value;
        isHexText = state.isHexText;
        if (isHexText) { base64 = util.getBase64FromHexText(body); body = undefined; }
        else if (body && state.isCRLF) body = replaceCRLF(body);
      }
    }
    sendRequest({ useH2: state.useH2 ? 1 : '', needResponse: true, url: url.replace(/^\/\//, ''), headers: headers, method: method, body: body, base64: base64, repeatCount: times, isHexText: isHexText, enableProxyRules: state.enableProxyRules });
  }

  function onComposerChange(e) {
    clearTimeout(composerTimerRef.current);
    composerTimerRef.current = setTimeout(saveComposer, 1000);
    var target = e === true ? e : e && e.target;
    if (target) {
      if (target === true || target.nodeName === 'SELECT') {
        var method = methodRef.current && methodRef.current.value;
        setState(function(s) { return Object.assign({}, s, { method: method }); }, updatePrettyData);
      }
      if (target === true || target.name === 'headers') {
        clearTimeout(typeTimerRef.current);
        typeTimerRef.current = setTimeout(function() {
          var headers = headersRef.current && headersRef.current.value;
          setState(function(s) { return Object.assign({}, s, { type: getType(util.parseHeaders(headers)) }); });
        }, 1000);
      }
    }
  }

  function onUrlChange(e) { onComposerChange(e); clearTimeout(_urlTimerRef.current); _urlTimerRef.current = setTimeout(showHints, 300); }
  function handleUrlKeyUp(e) { if (e.keyCode === 27) hideHints(); }
  function selectAll(e) { e.target.select(); showHints(); }
  function onUrlKeyDown(e) {
    var elem;
    if (e.keyCode === 38) {
      elem = hintElemRef.current && hintElemRef.current.find('.w-active');
      if (!state.showHints) showHints();
      if (elem && elem.length) { elem.removeClass('w-active'); elem = elem.prev('li').addClass('w-active'); }
      if (!elem || !elem.length) elem = hintElemRef.current && hintElemRef.current.find('li:last').addClass('w-active');
      if (elem && elem.length) util.ensureVisible(elem, hintElemRef.current);
      e.preventDefault();
    } else if (e.keyCode === 40) {
      elem = hintElemRef.current && hintElemRef.current.find('.w-active');
      if (!state.showHints) showHints();
      if (elem && elem.length) { elem.removeClass('w-active'); elem = elem.next('li').addClass('w-active'); }
      if (!elem || !elem.length) elem = hintElemRef.current && hintElemRef.current.find('li:first').addClass('w-active');
      if (elem && elem.length) util.ensureVisible(elem, hintElemRef.current);
      e.preventDefault();
    } else if (e.keyCode === 13) {
      elem = hintElemRef.current && hintElemRef.current.find('.w-active');
      var value = elem && elem.attr('title');
      if (value) setUrl(value);
      execute();
    } else {
      var curUrl = e.target.value;
      onKeyDown(e);
      if (curUrl && !e.target.value) { showHints(); setUrl(); }
    }
  }

  function setUrl(value) { if (urlRef.current) urlRef.current.value = value || ''; hideHints(); onComposerChange(); }
  function clickHints(e) { var value = e.target.title; if (value) setUrl(value); }
  function showHints() {
    var list = historyUrlsRef.current;
    if (!list || !list.length) { setState(function(s) { return Object.assign({}, s, { showHints: true }); }); loadHistory(); return; }
    var curUrl = urlRef.current && urlRef.current.value.trim() || '';
    var keyword = curUrl.toLowerCase();
    var urlHints = keyword ? list.filter(function(url) { return url.toLowerCase().indexOf(keyword) !== -1; }) : list;
    if (urlHints.length === 1 && curUrl === urlHints[0]) urlHints = null;
    setState(function(s) { return Object.assign({}, s, { showHints: true, urlHints: urlHints }); });
  }
  function hideHints() {
    if (state.showHints && hintsRef.current) $(hintsRef.current).find('.w-active').removeClass('w-active');
    setState(function(s) { return Object.assign({}, s, { showHints: false }); });
  }

  function loadHistory() {
    if (state.loading === 2) return;
    setState(function(s) { return Object.assign({}, s, { loading: 2 }); });
    dataCenter.getHistory(function(data) {
      if (Array.isArray(data)) {
        setState(function(s) { return Object.assign({}, s, { loading: 0, historyData: formatHistory(data) }); });
        return;
      }
      setTimeout(loadHistory, 6000);
    });
  }

  function formatHistory(data) {
    var result = [], histroyUrls = [], groupList = [], map = {}, hasSelected;
    data.forEach(function(item) {
      if (!item.url || typeof item.url !== 'string') return;
      if (histroyUrls.indexOf(item.url) === -1) histroyUrls.push(item.url);
      var opts = util.parseUrl(item.url), host = opts ? opts.host : '';
      var group = map[host];
      if (!group) { group = { title: host, list: [] }; groupList.push(group); map[host] = group; }
      if (item.selected) { if (hasSelected) item.selected = false; else hasSelected = true; }
      group.list.push(item);
      item.path = opts ? opts.path : item.url;
      item.protocol = /^([\w.-]+):\/\//i.test(item.url) ? RegExp.$1.toUpperCase() : 'HTTP';
      item.body = item.body || ''; result.push(item);
    });
    if (!hasSelected && result[0]) result[0].selected = true;
    result._groupList = groupList.reduce(function(list, group) { list.push({ title: group.title }); group.list.forEach(function(item) { list.push(item); }); return list; }, []);
    historyUrlsRef.current = histroyUrls;
    if (state.showHints) showHints();
    return result;
  }

  function addHistory(params) {
    var historyData = state.historyData.slice();
    params.date = Date.now();
    for (var i = 0, len = historyData.length; i < len; i++) {
      var item = historyData[i];
      if (item.url === params.url && item.method === params.method && item.headers === params.headers && item.body === params.body) {
        params.selected = item.selected; historyData.splice(i, 1); break;
      }
    }
    historyData.unshift(params);
    var overflow = historyData.length - MAX_COUNT;
    if (overflow > 0) historyData.splice(MAX_COUNT, overflow);
    setState(function(s) { return Object.assign({}, s, { historyData: formatHistory(historyData) }); });
  }

  function toggleHistory() { var showHistory = !state.showHistory; setState(function(s) { return Object.assign({}, s, { showHistory: showHistory }); }); if (showHistory) loadHistory(); hideHints(); }
  function hideHistory() { if (state.showHistory) setState(function(s) { return Object.assign({}, s, { showHistory: false }); }); }

  function onTabChange(e) { var tabName = e.target.name || 'Request'; if (tabName !== state.tabName) setState(function(s) { return Object.assign({}, s, { tabName: tabName }); }); }

  function onHexTextChange(e) {
    var isHexText = e.target.checked;
    storage.set('showHexTextBody', isHexText ? 1 : '');
    var body = bodyRef.current && bodyRef.current.value;
    if (body && body.trim()) {
      if (isHexText) {
        var isCRLF = state.isCRLF;
        if (_preBodyRef.current === body && (_isCRLFRef.current === !isCRLF)) { if (bodyRef.current) bodyRef.current.value = _preHexRef.current; }
        else { if (bodyRef.current) bodyRef.current.value = strToHex(isCRLF ? replaceCRLF(body) : body); }
      } else {
        _preBodyRef.current = hexToStr(body); _isCRLFRef.current = state.isCRLF; _preHexRef.current = body;
        if (bodyRef.current) bodyRef.current.value = _preBodyRef.current;
      }
    }
    setState(function(s) { return Object.assign({}, s, { isHexText: isHexText }); });
    saveComposer();
  }

  function onCRLFChange(e) { var isCRLF = e.target.checked; storage.set('useCRLBody', isCRLF ? 1 : ''); setState(function(s) { return Object.assign({}, s, { isCRLF: isCRLF }); }); }
  function onProxyRules(e) { var enable = e.target.checked; storage.set('composerProxyRules', enable ? 1 : ''); setState(function(s) { return Object.assign({}, s, { enableProxyRules: enable }); }); }
  function onShowPretty(e) { var show = e.target.checked; storage.set('showPretty', show ? 1 : 0); setState(function(s) { return Object.assign({}, s, { showPretty: show }); }, updatePrettyData); }
  function toggleH2(e) {
    if (!dataCenter.supportH2) { win.confirm('HTTP/2 requires Node.js LTS version v16+. Please upgrade', function(sure) { sure && window.open('https://nodejs.org/'); }); return; }
    var useH2 = e.target.checked; storage.set('useH2InComposer', useH2 ? 1 : '');
    setState(function(s) { return Object.assign({}, s, { useH2: useH2 }); });
  }
  function onBodyStateChange(e) { var disableBody = !e.target.checked; storage.set('disableComposerBody', disableBody ? 1 : ''); setState(function(s) { return Object.assign({}, s, { disableBody: disableBody }); }); }
  function focusEnableBody() { storage.set('disableComposerBody', ''); setState(function(s) { return Object.assign({}, s, { disableBody: false }); }); }
  function setRulesDisable(disableComposerRules) { storage.set('disableComposerRules', disableComposerRules ? 1 : 0); setState(function(s) { return Object.assign({}, s, { disableComposerRules: disableComposerRules }); }); }
  function onDisableChange(e) { setRulesDisable(!e.target.checked); }
  function enableRules() { if (state.disableComposerRules) setRulesDisable(false); }
  function onRulesChange() { clearTimeout(rulesTimerRef.current); rulesTimerRef.current = setTimeout(saveRules, 600); }
  function saveRules() { var rules = composerRulesRef.current && composerRulesRef.current.value; storage.set('composerRules', rules); setState(function(s) { return Object.assign({}, s, { rules: rules }); }); }
  function onTypeChange(e) {
    var target = e.target; if (target.nodeName !== 'INPUT') return;
    var type = target.getAttribute('data-type');
    if (type) {
      setState(function(s) { return Object.assign({}, s, { type: type }); });
      type = TYPES[type];
      var headers = util.parseHeaders(headersRef.current && headersRef.current.value || '');
      Object.keys(headers).forEach(function(name) {
        if (name.toLowerCase() === 'content-type') {
          if (type) { var addon = TYPE_CONF_RE.test(headers[name]) ? RegExp['$&'] : ''; headers[name] = type + addon; type = null; }
          else delete headers[name];
        }
      });
      if (type) headers['Content-Type'] = type;
      if (headersRef.current) headersRef.current.value = util.objectToString(headers);
      updatePrettyData(); saveComposer();
    }
  }
  function addHeader() { if (prettyHeadersRef.current) prettyHeadersRef.current.onAdd(); }
  function addField() { if (prettyBodyRef.current) prettyBodyRef.current.onAdd(); }
  function addUploadFiled() { if (uploadBodyRef.current) uploadBodyRef.current.onAdd(); }
  function onHeaderChange(key, newKey) {
    var headers = prettyHeadersRef.current && prettyHeadersRef.current.toString();
    if (headersRef.current) headersRef.current.value = headers;
    saveComposer();
    if (key && key.toLowerCase() === 'content-type' || newKey && newKey.toLowerCase() === 'content-type') setState(function(s) { return Object.assign({}, s, { type: getType(util.parseHeaders(headers)) }); });
  }
  function onFieldChange() { var body = prettyBodyRef.current && prettyBodyRef.current.toString(); if (body && state.isHexText) body = strToHex(body); if (bodyRef.current) bodyRef.current.value = body; saveComposer(); }
  function updateUploadData() {
    var fields = uploadBodyRef.current && uploadBodyRef.current.getFields(); var result = {}; var maxLen = MAX_UPLOAD_SIZE;
    fields && fields.forEach(function(field) {
      var value = result[field.name];
      var getValue = function(f) { if (!f.data || f.data.length > maxLen) return f.value; maxLen -= f.data.length; return { value: f.value, type: f.type, base64: util.bytesToBase64(f.data) }; };
      if (Array.isArray(value)) value.push(getValue(field)); else result[field.name] = value == null ? getValue(field) : [value, getValue(field)];
    });
    storage.set('composerUploadBody', JSON.stringify(result));
  }
  function formatJSON() { var body = bodyRef.current; if (!body || !body.value.trim()) return; var data = util.parseRawJson(body.value); if (data) { body.value = JSON.stringify(data, null, '  '); saveComposer(); } }
  function inspectJSON() { var body = bodyRef.current && bodyRef.current.value; events.trigger('showJsonViewDialog', body.trim()); }
  function onKeyDown(e) { if (e.ctrlKey || e.metaKey) { if (e.keyCode == 68) { e.target.value = ''; e.preventDefault(); e.stopPropagation(); } else if (e.keyCode == 88) e.stopPropagation(); } }
  function formatHeaders(e) { util.handleTab(e); onKeyDown(e); }
  function onFormat(e) { util.handleFormat(e, formatJSON); util.handleTab(e); onKeyDown(e); }

  function showParams() {
    var url = (urlRef.current && urlRef.current.value || '').replace(/#.*$/, '');
    var index = url.indexOf('?'); var hasQuery = index !== -1;
    var params = util.parseQueryString(hasQuery ? url.substring(index + 1) : '', null, null, decodeURIComponent);
    if (paramsEditorRef.current) paramsEditorRef.current.update(params);
    setState(function(s) { return Object.assign({}, s, { showParams: true, hasQuery: hasQuery }); });
  }
  function hideParams() { if (state.showParams) setState(function(s) { return Object.assign({}, s, { showParams: false }); }); }
  function toggleParams() { if (state.showParams) hideParams(); else showParams(); }
  function clearQuery() { win.confirm('Do you confirm the deletion of all params?', function(sure) { if (sure) { if (paramsEditorRef.current) paramsEditorRef.current.clear(); hideParams(); } }); }
  function addQueryParam() { if (paramsEditorRef.current) paramsEditorRef.current.onAdd(); }
  function onParamsChange() { var query = paramsEditorRef.current && paramsEditorRef.current.toString(); if (urlRef.current) urlRef.current.value = util.replacQuery(urlRef.current.value, query); saveComposer(); setState(function(s) { return Object.assign({}, s, { hasQuery: !!query }); }); }

  function repeatTimesChange(e) { var count = e.target.value.replace(/^\s*0*|[^\d]+/, ''); var repeatTimes = count.slice(0, 3); if (repeatTimes > MAX_REPEAT_TIMES) repeatTimes = MAX_REPEAT_TIMES; setState(function(s) { return Object.assign({}, s, { repeatTimes: repeatTimes }); }); }
  function repeatRequest(e) {
    if (e && e.type !== 'click' && e.keyCode !== 13) return;
    if (setRepeatTimesRef.current) setRepeatTimesRef.current.hide();
    if (_isReplayRef.current) onReplay(state.repeatTimes); else execute(null, state.repeatTimes);
  }
  function onReplay(times) { if (_selectedItemRef.current) sendRequest(Object.assign({}, _selectedItemRef.current, { repeatCount: times || 1, needResponse: false })); }
  function showRepeatTimes(isReplay) {
    _isReplayRef.current = isReplay;
    if (setRepeatTimesRef.current) setRepeatTimesRef.current.show();
    if (repeatBtnRef.current) repeatBtnRef.current.innerHTML = isReplay ? 'Replay' : 'Send';
    setTimeout(function() { var input = repeatTimesRef.current; if (input) { input.select(); input.focus(); } }, 300);
  }
  function handeHistoryReplay(item, repeatTimes) { _selectedItemRef.current = item; if (repeatTimes) showRepeatTimes(true); else onReplay(); }
  function handleHistoryEdit(item) { onCompose(item); hideHistory(); }

  function showCookiesDialog() {
    var url = urlRef.current && urlRef.current.value;
    var host = util.getHostname(url).toLowerCase();
    if (!/^[a-z.\d_-]+$/.test(host)) return message.info('Cookies not found');
    if (_pendingRef.current) return;
    _pendingRef.current = true;
    dataCenter.getCookies({ domain: host }, function(result, xhr) {
      _pendingRef.current = false;
      result = (result && result.cookies) || [];
      var maxCount = 30;
      if (result.length < maxCount) {
        var list = dataCenter.networkModal.getList();
        for (var i = list.length - 1; i >= 0; i--) {
          var item = list[i];
          if (util.getHostname(item.url) === host) {
            var cookie = item.req.headers.cookie;
            if (cookie && result.indexOf(cookie) === -1) { result.push(cookie); if (result.length >= maxCount) break; }
          }
        }
      }
      if (!result.length) return message.info('Cookies not found');
      if (result.length < maxCount) {
        var cookies = _cacheCookiesRef.current;
        if (cookies && cookies.domain === host) {
          for (var j = 0, len = cookies.cookies.length; j < len; j++) {
            var c = cookies.cookies[j];
            if (c && result.indexOf(c) === -1) { result.push(c); if (result.length >= maxCount) break; }
          }
        }
      }
      _cacheCookiesRef.current = { domain: host, cookies: result };
      if (cookiesDialogRef.current) cookiesDialogRef.current.show(result);
    });
  }

  function insertCookie(cookie) {
    var headers = util.parseHeaders(headersRef.current && headersRef.current.value || '');
    headers.cookie = cookie;
    if (headersRef.current) headersRef.current.value = util.objectToString(headers);
    if (state.showPretty && prettyHeadersRef.current) prettyHeadersRef.current.update(headers);
    saveComposer();
  }

  function onContextMenu(e) {
    e.preventDefault();
    var hideLoadTest = !dataCenter.whistleId;
    var data = util.getMenuPosition(e, 150);
    SEND_CTX_MENU[2].name = state.showHistory ? 'Hide History' : 'Show History';
    SEND_CTX_MENU[3].hide = hideLoadTest;
    data.list = SEND_CTX_MENU; data.className = 'w-ctx-sub-menu-left';
    if (contextMenuRef.current) contextMenuRef.current.show(data);
    hideHints();
  }
  function onClickContextMenu(action) {
    switch (action) {
      case 'Replay Times': return showRepeatTimes();
      case 'history': return toggleHistory();
      case 'file': return uploadFile();
      case 'Export': return exportData();
      case 'createApiTest': return util.showService('createApiTest');
      case 'copyAsScript': return util.showService('copyAsScript');
    }
  }

  function uploadFile() { if (!resultRef.current) { if (readLocalFileRef.current) readLocalFileRef.current.click(); } }
  function readLocalFile() {
    var file = new FormData(readLocalFileFormRef.current).get('localFile');
    if (file.size > MAX_FILE_SIZE) return win.alert('Maximum file size: 20MB');
    resultRef.current = true;
    util.readFile(file, function(data) { resultRef.current = false; localFileBase64Ref.current = util.bytesToBase64(data); execute(); });
    if (readLocalFileRef.current) readLocalFileRef.current.value = '';
  }

  function importFile() { events.trigger('showImportDialog', 'composer'); }
  function copyAsCURL() {
    var body = bodyRef.current && bodyRef.current.value || '';
    var base64 = '';
    if (state.isHexText) { base64 = util.getBase64FromHexText(body); body = ''; }
    var text = util.asCURL({ url: state.url || '', req: { method: state.method, headers: util.parseHeaders(state.headers), base64: base64, body: body } });
    util.copyText(text, true);
  }
  function exportData() {
    var data = getComposerData();
    data.disableBody = state.disableBody; data.rules = state.rules; data.disableComposerRules = state.disableComposerRules;
    data.isHexText = state.isHexText; data.isCRLF = state.isCRLF; data.type = 'setComposerData';
    data.enableProxyRules = state.enableProxyRules;
    events.trigger('showExportDialog', ['composer', data]);
  }

  function shakeMethod() { if (!hasBodyRef.current && methodRef.current) util.shakeElem($(methodRef.current)); }

  var modal = props.modal;
  var type = state.type, rules = state.rules, showPretty = state.showPretty, useH2 = state.useH2, pending = state.pending;
  var result = state.result || '', tabName = state.tabName, showParams = state.showParams;
  var showRequest = tabName === 'Request', showResponse = tabName === 'Response', showFrames = tabName === 'Frames';
  var statusCode = result ? result.res && result.res.statusCode : '';
  var isForm = type === 'form', method = state.method, hasBody = hasReqBody(method, state.url, state.headers);
  var showPrettyBody = showPretty && isForm && hasBody, showUpload = type === 'upload' && hasBody;
  var isStrictMode = dataCenter.isStrictMode(), disableComposerRules = isStrictMode || state.disableComposerRules;
  var isHexText = state.isHexText, isCRLF = state.isCRLF, disableBody = state.disableBody;
  var lockBody = pending || disableBody || !hasBody, showHistory = state.showHistory, urlHints = state.urlHints;
  var hasQuery = state.hasQuery, enableProxyRules = state.enableProxyRules, reqData = state.reqData;
  var tips = hasBody ? null : method + ' method is not allowed to have a request body';
  var composerTime = state.composerTime;
  var resProps = { 'Status Code': statusCode == null ? 'aborted' : statusCode, 'Total Duration': getComposerTime(composerTime) };
  hasBodyRef.current = hasBody;

  return (
    <div className={'fill box w-detail-ctn w-detail-com' + (showHistory ? ' w-show-history' : '') + (util.getBool(props.hide) ? ' hide' : '')}>
      <div className="fill v-box">
        <div className="w-com-url box">
          <Icon name="dashboard" className="w-com-history-btn" title={(showHistory ? 'Hide' : 'Show') + ' history list'} onClick={toggleHistory} />
          <select disabled={pending} value={method} onChange={onComposerChange} ref={methodRef} className="form-control w-com-method">
            {METHODS.map(function(m) { return <option value={m}>{m}</option>; })}
          </select>
          <input readOnly={pending} defaultValue={state.url} onChange={onUrlChange} onKeyUp={handleUrlKeyUp} onKeyDown={onUrlKeyDown} onFocus={selectAll} onDoubleClick={showHints} onBlur={hideHints} ref={urlRef} type="text" maxLength="8192" placeholder="Enter URL" className="fill w-com-input" />
          <button className="btn btn-secondary w-com-params" onClick={toggleParams}>Params</button>
          <button disabled={pending} onClick={execute} onContextMenu={onContextMenu} title={enableProxyRules ? null : 'Whistle Rules IGNORED'} className={'btn w-com-execute btn-' + (enableProxyRules ? 'primary' : 'info')}>
            <Icon name="send" />
          </button>
          <div className="w-filter-hint" style={{ display: state.showHints && urlHints && urlHints.length ? '' : 'none' }} onMouseDown={util.preventBlur}>
            <div className="w-filter-bar">
              <a onClick={toggleHistory}><Icon name="dashboard" />{showHistory ? 'Hide' : 'Show'} history</a>
              <CloseBtn onClick={hideHints} className="w-clear-hints" />
            </div>
            <ul ref={hintsRef} onClick={clickHints}>
              {urlHints ? urlHints.map(function(item) { return <li title={item}>{item}</li>; }) : null}
            </ul>
          </div>
        </div>
        <div className={'w-layer w-com-params-editor v-box' + (showParams ? '' : ' hide')}>
          <div className="w-filter-bar">
            <CloseBtn onClick={hideParams} className="w-close-params" />
            <a style={{display: hasQuery ? null : 'none'}} className="w-params-clear-btn" onClick={clearQuery}><Icon name="trash" />Clear</a>
            <a onClick={addQueryParam}>+Param</a>
          </div>
          <PropsEditor ref={paramsEditorRef} onChange={onParamsChange} callback={execute} />
        </div>
        <Divider vertical="true" leftWidth="72">
          <div ref={composerRulesRef} onDoubleClick={enableRules} title={isStrictMode ? TIPS : undefined} className="v-box fill w-com-rules">
            <div className="w-detail-inspectors-title">
              <label className="w-com-rules-label">
                <input disabled={pending} onChange={onDisableChange} checked={!state.disableComposerRules} type="checkbox" />Rules
              </label>
              <label className="w-com-proxy-rules" title="Whether to use the Rules in Whistle?">
                <input disabled={pending} type="checkbox" onChange={onProxyRules} checked={enableProxyRules} />Whistle Rules
              </label>
              <label className="w-com-use-h2">
                <input disabled={pending} type="checkbox" onChange={toggleH2} checked={dataCenter.supportH2 && useH2} />HTTP/2
              </label>
              <label className={'w-com-enable-body' + (hasBody ? '' : ' w-disabled')} title={tips} onClick={shakeMethod}>
                <input disabled={pending || !hasBody} checked={!disableBody && hasBody} type="checkbox" onChange={onBodyStateChange} />Body
              </label>
              <div className="w-com-btns">
                <a draggable="false" onClick={importFile}>Import</a>
                <a draggable="false" onClick={exportData}>Export</a>
                <a draggable="false" onClick={copyAsCURL}>AsCURL</a>
              </div>
            </div>
            <textarea readOnly={disableComposerRules || pending} defaultValue={rules} onKeyDown={util.handleTab} ref={composerRulesRef} onChange={onRulesChange} onDoubleClick={enableRules} style={{ background: !disableComposerRules && rules ? 'var(--b-filtered)' : undefined }} maxLength="8192" className="fill v-box w-com-rules" placeholder="Enter rules (Higher priority than Whistle Rules)" />
          </div>
          <div className="v-box fill">
            <div className="w-detail-inspectors-title w-com-tabs">
              <button onClick={onTabChange} name="Request" className={getTabClass(showRequest)}><Icon name="edit" />Request</button>
              <button title={result.url} onClick={onTabChange} name="Response" style={{fontWeight:'normal'}} className={getTabClass(showResponse)}><Icon name="arrow-left" />Response</button>
              <button title={result.url} id="whistleComposerFrames" onClick={onTabChange} name="Frames" style={{fontWeight:'normal'}} className={getTabClass(showFrames)}><Icon name="menu-hamburger" />Frames</button>
            </div>
            <Divider hide={!showRequest} vertical="true">
              <div className="fill v-box w-com-headers">
                <div className="w-com-bar" onChange={onTypeChange}>
                  <label><input onChange={onShowPretty} type="checkbox" checked={showPretty} />Pretty</label>
                  <label className="w-com-label">Type:</label>
                  {['form','upload','json','text','custom'].map(function(t) { return <label><input disabled={pending} data-type={t} name="type" type="radio" checked={type === t} />{t.charAt(0).toUpperCase()+t.slice(1)}</label>; })}
                  <div className="flex-1" />
                  <button disabled={pending} className="btn btn-secondary" onClick={showCookiesDialog}>Cookies</button>
                  <button disabled={pending} className="btn btn-primary" onClick={addHeader}>+Header</button>
                </div>
                <textarea readOnly={pending} defaultValue={state.headers} onChange={onComposerChange} maxLength={MAX_HEADERS_SIZE} onKeyDown={formatHeaders} ref={headersRef} placeholder="Enter headers" name="headers" className={'fill v-box' + (showPretty ? ' hide' : '')} />
                <PropsEditor disabled={pending} ref={prettyHeadersRef} isHeader="1" hide={!showPretty} onChange={onHeaderChange} callback={execute} />
              </div>
              <div className={'fill v-box w-com-body' + (disableBody ? ' w-com-disable-body' : '')}>
                <div className="w-com-bar">
                  <label className="w-com-label" onClick={shakeMethod}><input disabled={pending || !hasBody} checked={!disableBody && hasBody} type="checkbox" onChange={onBodyStateChange} />Body</label>
                  <label className={'w-com-hex-text' + (isHexText ? ' w-checked' : '') + (showUpload || showPrettyBody ? ' hide' : '')} onDoubleClick={focusEnableBody}><input disabled={pending} checked={isHexText} type="checkbox" onChange={onHexTextChange} />HexText</label>
                  <label className={'w-com-crlf' + (isHexText || showPrettyBody || showUpload ? ' hide' : '') + (isCRLF ? ' w-checked' : '')} onDoubleClick={focusEnableBody}><input disabled={pending} checked={isCRLF} onChangeCapture={onCRLFChange} type="checkbox" />CRLF</label>
                  <button disabled={pending} className={'btn btn-secondary' + (showPrettyBody || isHexText || showUpload ? ' hide' : '')} onClick={formatJSON}>Format</button>
                  <button className={'btn btn-primary' + (showPrettyBody || isHexText || showUpload ? ' hide' : '')} onClick={inspectJSON}>Inspect</button>
                  <button disabled={lockBody} className={'btn btn-primary' + ((showPrettyBody && !isHexText) || showUpload ? '' : ' hide')} onClick={showUpload ? addUploadFiled : addField}>+Param</button>
                </div>
                {tips && <div className="w-record-status" onClick={shakeMethod}>{tips}</div>}
                <textarea readOnly={lockBody} defaultValue={state.body} onChange={onComposerChange} maxLength={MAX_BODY_SIZE} onDoubleClick={focusEnableBody} onClick={shakeMethod} style={{ fontFamily: isHexText ? 'monospace' : undefined }} onKeyDown={onFormat} ref={bodyRef} placeholder={'Enter ' + (isHexText ? 'hex text' : 'body')} className={'fill v-box' + (showPrettyBody || showUpload ? ' hide' : '')} />
                <PropsEditor onDoubleClick={focusEnableBody} disabled={lockBody} ref={prettyBodyRef} hide={!showPrettyBody || showUpload} onChange={onFieldChange} callback={execute} />
                <PropsEditor onDoubleClick={focusEnableBody} disabled={lockBody} ref={uploadBodyRef} hide={!showUpload} onChange={updateUploadData} onUpdate={updateUploadData} callback={execute} allowUploadFile />
              </div>
            </Divider>
            <LazyInit inited={showResponse}>
              <div style={{ display: showResponse ? undefined : 'none' }} className={'w-com-res w-com-res-' + getStatus(statusCode)}>
                <button onClick={onTabChange} name="Request" className="btn btn-secondary w-com-back-btn" title="Back to Request"><Icon name="menu-left" /></button>
                <Properties modal={resProps} />
                <ViewInspector reqId={state.reqId} />
              </div>
            </LazyInit>
            <LazyInit inited={showResponse}><ResDetail inComposer="1" modal={result} hide={!showResponse} /></LazyInit>
            <LazyInit inited={showFrames}><Frames hide={!showFrames} data={reqData} frames={reqData && reqData.frames} /></LazyInit>
          </div>
        </Divider>
      </div>
      <ContextMenu onClick={onClickContextMenu} ref={contextMenuRef} />
      <Dialog ref={setRepeatTimesRef} wstyle="w-replay-count-dialog">
        <div className="modal-body">
          <label>Times:<input ref={repeatTimesRef} placeholder={'<= ' + MAX_REPEAT_TIMES} onKeyDown={repeatRequest} onChange={repeatTimesChange} value={state.repeatTimes} className="form-control" maxLength="3" /></label>
          <button type="button" ref={repeatBtnRef} onKeyDown={repeatRequest} tabIndex="0" onMouseDown={util.preventBlur} className="btn btn-primary" onClick={repeatRequest} disabled={!state.repeatTimes}>Send</button>
        </div>
      </Dialog>
      <CookiesDialog onInsert={insertCookie} ref={cookiesDialogRef} />
      <HistoryData show={showHistory} data={state.historyData} onClose={hideHistory} onReplay={handeHistoryReplay} onEdit={handleHistoryEdit} />
      <form ref={readLocalFileFormRef} encType="multipart/form-data" style={{ display: 'none' }}>
        <input ref={readLocalFileRef} onChange={readLocalFile} type="file" name="localFile" />
      </form>
    </div>
  );
});

module.exports = Composer;
