var React = require('react');
var $ = require('jquery');
var Dialog = require('./dialog');
var CopyBtn = require('./copy-btn');
var util = require('./util');
var dataCenter = require('./data-center');
var getGroupRules = require('./protocols').getGroupRules;
var win = require('./win');
var message = require('./message');
var events = require('./events');
var PropsEditor = require('./props-editor');
var Icon = require('./icon');
var HelpIcon = require('./help-icon');
var CloseBtn = require('./close-btn');

var MAX_LEN = 64;
var fakeIframe = 'javascript:"<style>html,body{padding:0;margin:0}</style><textarea></textarea>"';
var HIDE_STYLE = { display: 'none' };
var iframeStyle = {
  padding: 0,
  border: 'none',
  width: 840,
  height: 360,
  margin: 0,
  verticalAlign: 'top'
};
var VAL_SEP_RE = /^\s*?`{3,}\s*?$/mg;
var INLINE_PROTOCOLS = ['http://', 'https://', 'ws://', 'wss://', 'tunnel://', 'redirect://', 'locationHref://', 'statusCode://', 'style://',
  'pipe://', 'host://', 'xhost://', 'proxy://', 'xproxy://', 'http-proxy://', 'xhttp-proxy://', 'https-proxy://', 'xhttps-proxy://',
  'socks://', 'xsocks://', 'pac://', 'weinre://', 'log://', 'excludeFilter://', 'includeFilter://', 'ignore://', 'skip://', 'enable://',
  'disable://', 'delete://', 'method://', 'replaceStatus://', 'referer://', 'auth://', 'ua://', 'cache://', 'attachment://', 'forwardedFor://',
  'responseFor://', 'reqDelay://', 'resDelay://', 'reqSpeed://', 'resSpeed://', 'reqType://', 'resType://', 'reqCharset://', 'resCharset://',
  'reqWrite://', 'resWrite://', 'reqWriteRaw://', 'resWriteRaw://', 'sniCallback://', 'lineProps://'];
var COMMON_OPS = ['Map Local', 'Map Remote', 'DNS Spoofing', 'Modify URL', 'Modify Method', 'Request Headers', 'Response Headers',
  'Request Body', 'Response Body', 'Response 404', 'Response 500', 'Abort Request', 'Abort Response', 'Delay Request', 'Delay Response'];
var HTTP_PROTOCOLS = ['http://', 'https://', 'ws://', 'wss://'];
var HTTP_RE = /^(?:http|ws)s?:\/\//;
var JSON_STR = '{\n  \n}';
var IPV6_RE = /^\[([\w:]+)\](:\d{1,5})?$/;
var HOST_RE = /^[a-z][a-z\d_:-]+(?:\.[a-z][a-z\d_:-]+)+?$/;

function getDefaultValue(value) {
  var val = value && value.trim();
  if (!val || val[0] !== '{' || val[val.length - 1] !== '}') {
    return JSON_STR;
  }
  return value;
}

function getStyle(show) {
  return show ? null : HIDE_STYLE;
}

function getDefaultHost(value) {
  value = value && value.trim() || '';
  if (value === 'localhost' || HOST_RE.test(value) || IPV6_RE.test(value)) {
    return value;
  }
  return '127.0.0.1:8080';
}

function trim(str) {
  return str ? str.trim() : '';
}

function wrapValue(name, sep, str) {
  return '\n' + sep + ' ' + name + '\n' + str + '\n' + sep;
}

function getInlineValue(name, str) {
  name = trim(name);
  if (!name || !str) {
    return '';
  }
  var sep = '```';
  if(str.indexOf(sep) === -1) {
    return wrapValue(name, sep, str);
  }
  var list = str.match(VAL_SEP_RE).map(trim);
  for (var i = 0; i < 11; i++) {
    if (list.indexOf(sep) === -1) {
      return wrapValue(name, sep, str);
    }
    sep += '`';
  }

  return wrapValue(name, '````````````', str);
}

function getValue(item, key) {
  var req = item.req;
  var res = item.res || '';
  switch(key) {
  case 'blank':
    return '';
  case 'url':
    return item.url;
  case 'method':
    return req.method;
  case 'reqHeaders':
    return JSON.stringify(req.headers, null, '  ');
  case 'resHeaders':
    return item.res.headers ? JSON.stringify(res.headers, null, '  ') : '';
  case 'reqBody':
    return util.getBody(req, true);
  case 'resBody':
    return util.getBody(res);
  case 'reqJson':
    return util.getJsonStr(req, true, decodeURIComponent);
  case 'resJson':
    return util.getJsonStr(res);
  case 'reqRaw':
    return util.getReqRawHeaders(item) + '\r\n\r\n' + util.getBody(req, true);
  case 'resRaw':
    return util.getResRawHeaders(item) + '\r\n\r\n' + util.getBody(res);
  case 'statusCode':
    return res.statusCode;
  }
  return '';
}

function isValue(str) {
  return str[0] === '(' && str[str.length - 1] === ')';
}

function MockDialog(props, ref) {
  var _React$useState = React.useState(function () {
    return {
      rules: '',
      dataSrc: 'resBody',
      valueType: 'file',
      protocol: 'file://',
      inlineValue: '',
      comment: '',
      pattern: '',
      suffixType: '',
      keyName: '',
      inlineKey: '',
      item: null,
      hasChanged: false,
      showParams: false,
      hasQuery: false
    };
  }), state = _React$useState[0], setState = _React$useState[1];

  var mockDialogRef = React.useRef(null);
  var urlRef = React.useRef(null);
  var keyNameRef = React.useRef(null);
  var paramsEditorRef = React.useRef(null);
  var iframeRef = React.useRef(null);
  var valueTypeRef = React.useRef(null);
  var textareaRef = React.useRef(null);

  // Use a ref for state that needs to be read in callbacks without stale closure
  var stateRef = React.useRef(state);
  stateRef.current = state;

  var isValuesKey = function (dataSrc) {
    return (dataSrc || stateRef.current.dataSrc)[0] === '{';
  };

  var getValueType = function () {
    var curState = stateRef.current;
    var valueType = curState.valueType;
    if (valueType !== 'file') {
      return valueType;
    }
    var protocol = curState.protocol;
    return INLINE_PROTOCOLS.indexOf(protocol) === -1 ? valueType : 'inline';
  };

  var getKeyName = function () {
    var curState = stateRef.current;
    if (isValuesKey()) {
      return curState.dataSrc.slice(1, -1);
    }
    return curState.keyName;
  };

  var updateRulesFromState = function (s) {
    var pattern = trim(s.pattern);
    if (!pattern) {
      return Object.assign({}, s, { rules: '' });
    }
    var protocol = s.protocol || 'file://';
    var rules = pattern + ' ' + protocol;
    var curValueType = s.valueType;
    if (curValueType !== 'file') {
      // keep as is
    } else {
      curValueType = INLINE_PROTOCOLS.indexOf(protocol) === -1 ? curValueType : 'inline';
    }
    var suffixType = s.suffixType;
    if (curValueType === 'file') {
      rules += 'temp/current_file_hash_placeholder' + (suffixType || '');
    } else if (curValueType === 'key') {
      var isVK = (s.dataSrc)[0] === '{';
      rules += isVK ? s.dataSrc : (s.keyName ? '{' + s.keyName + '}' : '');
    } else {
      var inlineValue = s.inlineValue;
      if (!/\s/.test(inlineValue)) {
        if (HTTP_PROTOCOLS.indexOf(protocol) !== -1 && HTTP_RE.test(inlineValue)) {
          rules = pattern + ' ' + inlineValue;
        } else {
          rules += inlineValue;
        }
      } else {
        inlineValue = getInlineValue(s.inlineKey, inlineValue);
        rules += (inlineValue ? '{' + s.inlineKey + '}' : '') + inlineValue;
      }
    }
    return Object.assign({}, s, { rules: rules });
  };

  var setStateAndUpdateRules = function (changes) {
    setState(function (s) {
      var next = Object.assign({}, s, changes);
      return updateRulesFromState(next);
    });
  };

  var wrapComment = function () {
    var s = stateRef.current;
    var rules = s.rules;
    if (!rules || getValueType() !== 'file') {
      return rules;
    }
    var comment = s.comment.trim();
    return comment ? '# ' + comment + '\n' + rules : rules;
  };

  var getValues = function () {
    var valueType = getValueType();
    var isFile = valueType === 'file';
    if (!isFile && valueType !== 'key') {
      return;
    }
    var values = {
      isFile: isFile,
      name: getKeyName()
    };
    var value = textareaRef.current.value;
    var dataSrc = stateRef.current.dataSrc;
    var item = stateRef.current.item;
    if (isFile && value === getValue(item, dataSrc)) {
      if (dataSrc === 'reqBody') {
        values.base64 = item.req.base64;
      } else if (dataSrc === 'resBody') {
        values.base64 = item.res.base64;
      }
    }
    if (!values.base64) {
      values.value = value;
    }
    return values;
  };

  var exportFn = function () {
    var data = [wrapComment()];
    var values = getValues();
    if (values) {
      data.push(values);
    }
    events.trigger('showExportDialog', ['mock', data]);
  };

  var selectAllText = function (e) {
    e.target.select();
  };

  var onPatternChange = function (e) {
    var pattern = e.target.value.replace(/\s+/g, '');
    setStateAndUpdateRules({ pattern: pattern });
  };

  var onInlineValueChange = function (e) {
    var inlineValue = e.target.value;
    setStateAndUpdateRules({ inlineValue: inlineValue });
  };

  var onKeyNameChange = function (e) {
    var keyName = e.target.value.replace(/\s+/g, '');
    setStateAndUpdateRules({ keyName: keyName });
  };

  var onValueTypeChange = function (e) {
    var value = e.target.value;
    var s = stateRef.current;
    var protocol = s.protocol;
    value = INLINE_PROTOCOLS.indexOf(protocol) === -1 ? value : 'inline';
    if (value === 'key' && !isValuesKey()) {
      util.shakeElem($(keyNameRef.current));
    }
    setStateAndUpdateRules({ valueType: value });
  };

  var onProtoChange = function (e) {
    var protocol = e.target.value;
    var curValue = stateRef.current.inlineValue;
    switch (protocol) {
    case 'Abort Request':
      setStateAndUpdateRules({ protocol: 'enable://', valueType: 'inline', inlineValue: 'abort' });
      break;
    case 'Abort Response':
      setStateAndUpdateRules({ protocol: 'enable://', valueType: 'inline', inlineValue: 'abortRes' });
      break;
    case 'Delay Request':
      setStateAndUpdateRules({ protocol: 'reqDelay://', valueType: 'inline', inlineValue: curValue > 0 ? curValue : '5000' });
      break;
    case 'Delay Response':
      setStateAndUpdateRules({ protocol: 'resDelay://', valueType: 'inline', inlineValue: curValue > 0 ? curValue : '5000' });
      break;
    case 'Modify URL':
      setStateAndUpdateRules({ protocol: 'urlParams://', valueType: 'inline', inlineValue: getDefaultValue(curValue) });
      break;
    case 'Request Headers':
      setStateAndUpdateRules({ protocol: 'reqHeaders://', valueType: 'inline', inlineValue: getDefaultValue(curValue) });
      break;
    case 'Response Headers':
      setStateAndUpdateRules({ protocol: 'resHeaders://', valueType: 'inline', inlineValue: getDefaultValue(curValue) });
      break;
    case 'Request Body':
      setStateAndUpdateRules({ protocol: 'reqMerge://', valueType: 'inline', inlineValue: getDefaultValue(curValue) });
      break;
    case 'Response Body':
      setStateAndUpdateRules({ protocol: 'resMerge://', valueType: 'inline', inlineValue: getDefaultValue(curValue) });
      break;
    case 'Response 404':
      setStateAndUpdateRules({ protocol: 'statusCode://', valueType: 'inline', inlineValue: '404' });
      break;
    case 'Response 500':
      setStateAndUpdateRules({ protocol: 'statusCode://', valueType: 'inline', inlineValue: '500' });
      break;
    case 'DNS Spoofing':
      setStateAndUpdateRules({ protocol: 'host://', valueType: 'inline', inlineValue: getDefaultHost(curValue) });
      break;
    case 'Map Remote':
      setStateAndUpdateRules({ protocol: 'https://', valueType: 'inline', inlineValue: '' });
      break;
    case 'Modify Method':
      setStateAndUpdateRules({ protocol: 'method://', valueType: 'inline', inlineValue: '' });
      break;
    case 'Map Local':
      setStateAndUpdateRules({ protocol: 'file://', valueType: 'inline', inlineValue: '' });
      break;
    default:
      setStateAndUpdateRules({ protocol: protocol });
    }
  };

  var onSourceChange = function (e) {
    var dataSrc = e.target.value;
    var updateValue = function() {
      setStateAndUpdateRules({ dataSrc: dataSrc });
      if (isValuesKey(dataSrc)) {
        var valuesModal = dataCenter.valuesModal;
        var item = valuesModal.getItem(dataSrc.slice(1, -1));
        textareaRef.current.value = item && item.value || '';
      } else {
        textareaRef.current.value = getValue(stateRef.current.item, dataSrc);
      }
    };
    if (!stateRef.current.hasChanged) {
      return updateValue();
    }
    win.confirm('Unsaved changes will be lost. Continue?', function(sure) {
      if (sure) {
        updateValue();
        setState(function (s) { return Object.assign({}, s, { hasChanged: false }); });
      }
    });
  };

  var formatValue = function () {
    var textarea = textareaRef.current;
    try {
      var val = textarea.value.trim();
      if (val[0] === '{' || val[0] === '[') {
        var formattedVal = JSON.stringify(JSON.parse(val), null, '  ');
        if (textarea.value !== formattedVal) {
          textarea.value = formattedVal;
          setState(function (s) { return Object.assign({}, s, { hasChanged: true }); });
        }
      }
    } catch (e) {
      message.error(e.message);
    }
  };

  var clearValue = function () {
    textareaRef.current.value = '';
  };

  var removeRules = function () {
    win.confirm('Do you confirm the deletion of the rules?', function(sure) {
      sure && setStateAndUpdateRules({ pattern: '' });
    });
  };

  var hideParams = function () {
    if (stateRef.current.showParams) {
      setState(function (s) { return Object.assign({}, s, { showParams: false }); });
    }
  };

  var showParams = function () {
    var url = urlRef.current.value.replace(/#.*$/, '');
    var index = url.indexOf('?');
    var hasQuery = index !== -1;
    var query = hasQuery ? url.substring(index + 1) : '';
    var params = util.parseQueryString(query, null, null, decodeURIComponent);
    paramsEditorRef.current.update(params);
    if (stateRef.current.showParams) {
      setState(function (s) { return Object.assign({}, s, { hasQuery: hasQuery }); });
    } else {
      setState(function (s) { return Object.assign({}, s, { showParams: true, hasQuery: hasQuery }); });
    }
  };

  var toggleParams = function () {
    if (stateRef.current.showParams) {
      hideParams();
    } else {
      showParams();
    }
  };

  var clearQuery = function () {
    win.confirm('Do you confirm the deletion of all params?', function(sure) {
      if (sure) {
        paramsEditorRef.current.clear();
        hideParams();
      }
    });
  };

  var addQueryParam = function () {
    paramsEditorRef.current.onAdd();
  };

  var onParamsChange = function () {
    var query = paramsEditorRef.current.toString();
    var elem = urlRef.current;
    setState(function (s) {
      var next = Object.assign({}, s, {
        hasQuery: !!query,
        pattern: util.replacQuery(elem.value, query)
      });
      return updateRulesFromState(next);
    });
  };

  var saveValue = function () {
    var value = textareaRef.current.value;
    var filename = getKeyName();
    dataCenter.values.add({
      name: filename,
      value: value
    }, function (result, xhr) {
      if (result && result.ec === 0) {
        events.trigger('addNewValuesFile', {
          filename: filename,
          data: value
        });
        mockDialogRef.current.hide();
      } else {
        util.showSystemError(xhr);
      }
    });
  };

  var save = function (force) {
    var rules = stateRef.current.rules;
    var keyName = getKeyName();
    var valueType = getValueType();
    var showKeyValue = valueType === 'key';
    var next = function(sure) {
      if (!sure) {
        return;
      }
      if (rules && force !== true) {
        return events.trigger('showRulesDialog', {
          rules: wrapComment(),
          values: getValues()
        });
      }
      saveValue();
    };
    if (showKeyValue) {
      if (!keyName) {
        keyNameRef.current && keyNameRef.current.focus();
        return message.error('The key name is required');
      }
      if (force === true) {
        var item = dataCenter.getValuesModal().getItem(keyName);
        if (item && item.value !== textareaRef.current.value) {
          return win.confirm('The name \'' + keyName + '\' is already in use. Overwrite?', next);
        }
      }
    }
    next(true);
  };

  var saveValueOnly = function () {
    if (getValueType() !== 'key' && !isValuesKey()) {
      util.shakeElem($(valueTypeRef.current));
      return message.info('Switch to \'Key Value\' mode, and set the corresponding key name');
    }
    save(true);
  };

  var trimInline = function () {
    var inlineValue = stateRef.current.inlineValue;
    setStateAndUpdateRules({ inlineValue: inlineValue.trim() });
  };

  var clearInline = function () {
    setStateAndUpdateRules({ inlineValue: '' });
  };

  var asValue = function () {
    var inlineValue = stateRef.current.inlineValue;
    if (/\s/.test(inlineValue)) {
      return;
    }
    if (!isValue(inlineValue)) {
      inlineValue = '(' + inlineValue + ')';
    }
    setStateAndUpdateRules({ inlineValue: inlineValue });
  };

  var valueNotChanged = function () {
    return isValuesKey() ? !stateRef.current.hasChanged : getValueType() !== 'key';
  };

  var onComment = function (e) {
    setState(function (s) { return Object.assign({}, s, { comment: e.target.value }); });
  };

  // Expose show method via ref
  React.useImperativeHandle(ref, function () {
    return {
      show: function (item, dataSrc) {
        if (!item) {
          return;
        }
        var headers = item.res.headers;
        var type = util.getContentType(headers);
        var keyName = util.getFilename(item, true) || '';
        dataSrc = dataSrc || 'resBody';
        type = type ? type.toLowerCase() : '';
        if (type === 'img') {
          type = headers['content-type'];
          type = type.split('/')[1].split(';')[0].trim().toLowerCase().replace(/^x-/i, '');
        } else if (type === 'text') {
          type = 'txt';
        } else if (!type && /\.([\w-]+)$/.test(keyName)) {
          type = RegExp.$1;
        }
        type = type ? '.' + type : '';
        mockDialogRef.current.show();
        var newState = {
          hasChanged: false,
          item: item,
          pattern: item.url,
          dataSrc: dataSrc,
          suffixType: type,
          valueType: 'file',
          keyName: keyName.substring(0, MAX_LEN),
          inlineKey: 'mock_' + util.getTempName() + type,
          protocol: dataSrc === 'resRaw' ? 'rawfile://' : 'file://'
        };
        setState(function (s) {
          var next = Object.assign({}, s, newState);
          return updateRulesFromState(next);
        });
        var url = urlRef.current;
        setTimeout(function() {
          url.select();
          url.focus();
        }, 600);
        textareaRef.current.value = getValue(item, dataSrc);
      }
    };
  });

  React.useEffect(function () {
    var iframe = iframeRef.current;
    var initTextArea = function() {
      var textarea = iframe.contentWindow.document.querySelector('textarea');
      var style = textarea && textarea.style;
      textareaRef.current = textarea;
      if (style) {
        style.resize = 'none';
        style.border = 'none';
        style.width = iframeStyle.width + 'px';
        style.height = iframeStyle.height + 'px';
        style.padding = '5px';
        style.border = '1px solid var(--c-border, #ccc)';
        style.borderRadius = '3px';
        textarea.maxLength = 1024 * 1024 * 3;
        textarea.placeholder='Enter value';
        textarea.addEventListener('input', function() {
          setState(function (s) { return Object.assign({}, s, { hasChanged: true }); });
        });
        textarea.addEventListener('focus', hideParams);
        textarea.onkeydown = function(e) {
          if ((e.ctrlKey || e.metaKey) && e.keyCode === 83) {
            e.preventDefault();
          }
          util.handleFormat(e, formatValue);
          util.handleTab(e);
        };
      }
    };
    iframe.onload = initTextArea;
    initTextArea();
    events.on('hideMockDialog', function() {
      mockDialogRef.current.hide();
    });
    events.on('addMockRulesSuccess', function() {
      if (getValueType() === 'file') {
        setState(function (s) { return Object.assign({}, s, { comment: '' }); });
      }
    });
    $(document).on('click mousedown', function(e) {
      var target = $(e.target);
      if (!(target.closest('.w-com-params').length ||
        target.closest('.w-com-params-editor').length ||
        target.closest('.w-com-dialog').length ||
        target.closest('.w-win-dialog').length)) {
        hideParams();
      }
    });
  }, []);

  // render
  var valueType = getValueType();
  var isFile = valueType === 'file';
  var showKeyValue = valueType !== 'inline';
  var inlineValue = state.inlineValue;
  var rules = state.rules;
  var showParamsState = state.showParams;
  var hasQuery = state.hasQuery;
  var dataSrc = state.dataSrc || '';
  var preStyle = getStyle(rules);
  var protoList = getGroupRules();
  var valuesModal = dataCenter.getValuesModal();
  var wrappedRules = wrapComment();

  return (
    <Dialog ref={mockDialogRef} wstyle="w-mock-dialog">
      <div className={'modal-body' + (isFile ? ' w-mock-file' : '')}>
        <CloseBtn />
        <div className="w-mock-row">
          <span>
            <HelpIcon docsUrl="rules/pattern.html" />
              URL Pattern:
          </span>
          <input ref={urlRef} onChange={onPatternChange} onFocus={selectAllText} placeholder="Enter url pattern"
            value={state.pattern} className="form-control w-url-pattern" maxLength="1200" />
          <button
            className="btn btn-secondary w-com-params"
            onClick={toggleParams}
          >
                Params
          </button>
        </div>
        <div className="w-mock-row">
          <span>Operation:</span>
          <select className="form-control w-mock-protocol" onChange={onProtoChange} value={state.protocol}>
            {
              COMMON_OPS.map(function(proto) {
                return <option key={proto} value={proto}>{proto}</option>;
              })
            }
            <option disabled>─────────</option>
            {protoList.map(function(item) {
              var list = item[1];
              return list.length ? <optgroup key={item[0]} label={item[0]}>
                {
                  list.map(function(proto) {
                    return <option key={proto} value={proto}>{proto}</option>;
                  })
                }
              </optgroup> : null;
            })}
          </select>
          <select ref={valueTypeRef} onChange={onValueTypeChange} value={valueType} className="form-control w-mock-value-options">
            <option value="file">System File</option>
            <option value="key">Key Value</option>
            <option value="inline">Inline Value</option>
          </select>
          <select className="form-control w-mock-value-type" onChange={onSourceChange} value={dataSrc} style={getStyle(showKeyValue)} title={dataSrc}>
            <option value="blank">Blank</option>
            <option value="url">URL</option>
            <option value="method">Method</option>
            <option value="statusCode">Status Code</option>
            <option value="reqHeaders">Request Headers</option>
            <option value="resHeaders">Response Headers</option>
            <option value="reqBody">Request Body</option>
            <option value="resBody">Response Body</option>
            <option value="reqJson">Request JSON</option>
            <option value="resJson">Response JSON</option>
            <option value="reqRaw">Request Raw</option>
            <option value="resRaw">Response Raw</option>
            {
              valuesModal.list.map(function(key) {
                key = '{' + key + '}';
                return <option value={key}>{key}</option>;
              })
            }
          </select>
          <label className="w-mock-comment">
            # Comment:
            <input
              className="form-control"
              placeholder="Enter rule comment"
              value={state.comment}
              onChange={onComment}
              maxLength={32}
            />
          </label>
          <textarea onChange={onInlineValueChange} className="w-mock-inline" placeholder="Enter value"
            style={getStyle(!showKeyValue)} maxLength="1200" value={inlineValue} />
          <div style={getStyle(!showKeyValue && inlineValue)} className="w-mock-action">
            <a onClick={asValue} style={getStyle(!/\s/.test(inlineValue) && !isValue(inlineValue))}>AsValue</a>
            <a onClick={trimInline} style={getStyle(/^\s|\s$/.test(inlineValue))}>Trim</a>
            <a onClick={clearInline}>Clear</a>
          </div>
          <input ref={keyNameRef} onChange={onKeyNameChange} placeholder="Enter key name"
            value={isValuesKey() ? dataSrc.slice(1, -1) : state.keyName}
            readOnly={isValuesKey()} onFocus={selectAllText} className="form-control w-mock-key-name"
            style={getStyle(showKeyValue && !isFile)} maxLength={MAX_LEN} />
        </div>
        <div className="w-mock-row" style={getStyle(showKeyValue)}>
          <span>
            Value:
          </span>
          <div className="w-fake-iframe w-fix-drag"><iframe ref={iframeRef} data-type="fake" onLoad={dataCenter.handleIframeLoad}
            src={fakeIframe} style={iframeStyle}/></div>
          <div style={getStyle(showKeyValue)} className="w-mock-action">
            <a onClick={formatValue}>Format</a>
            <a onClick={clearValue}>Clear</a>
          </div>
        </div>
        <div className="w-mock-row" style={preStyle}>
          <span style={{marginTop: 8}}>
              Rules:
          </span>
          <pre className="w-mock-preview">
            {wrappedRules}
          </pre>
          <Icon name="trash" onClick={removeRules} />
          <div className="w-mock-rules-action">
            <CopyBtn value={wrappedRules} />
          </div>
        </div>
      </div>
      <div className="modal-footer">
        <button
          type="button"
          className="btn btn-secondary"
          data-bs-dismiss="modal"
        >
          Cancel
        </button>
        <button
          type="button"
          className="btn btn-info"
          onClick={exportFn}
          disabled={!rules}
        >
          Export
        </button>
        {
          showKeyValue ? <button
            type="button"
            className="btn btn-secondary"
            onClick={saveValueOnly}
          >
            Save As Values
          </button> : null
        }
        {
          isFile ?
            <button
              type="button"
              className="btn btn-primary"
              onClick={save}
              disabled={!rules}
              title={rules ? '' : 'Please enter URL Pattern first'}
            >
            Save As Rules
            </button> : <button
              type="button"
              className="btn btn-primary"
              onClick={save}
              disabled={!rules && valueNotChanged()}
            >
              {rules ? 'Save As Rules' + (!showKeyValue || valueNotChanged()  ? '' : ' & Values') : 'Save As Values'}
            </button>
        }
      </div>
      <div
        className={'w-layer w-com-params-editor v-box' + (showParamsState ? '' : ' hide')}
      >
        <div className="w-filter-bar">
          <CloseBtn onClick={hideParams} className="w-close-params" />
          <a style={{display: hasQuery ? null : 'none'}} className="w-params-clear-btn" onClick={clearQuery}>
            <Icon name="trash" />Clear
          </a>
          <a onClick={addQueryParam}>
              +Param
          </a>
        </div>
        <PropsEditor
          ref={paramsEditorRef}
          onChange={onParamsChange}
        />
      </div>
    </Dialog>
  );
}

MockDialog = React.forwardRef(MockDialog);

var MockDialogWrap = React.memo(React.forwardRef(function MockDialogWrap(props, ref) {
  var mockDialogRef = React.useRef(null);

  React.useImperativeHandle(ref, function () {
    return {
      show: function (text, dataSrc) {
        mockDialogRef.current.show(text, dataSrc);
      }
    };
  });

  return <MockDialog ref={mockDialogRef} />;
}), function () { return true; });

module.exports = MockDialogWrap;
