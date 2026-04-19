var React = require('react');
var ReactDOM = require('react-dom');
var Dialog = require('./dialog');
var events = require('./events');
var dataCenter = require('./data-center');
var util = require('./util');
var message = require('./message');
var win = require('./win');
var Icon = require('./icon');
var CloseBtn = require('./close-btn');

var MAX_LEN = 1024 * 1024 * 11;
var fakeIframe = 'javascript:"<style>html,body{padding:0;margin:0}</style><textarea></textarea>"';
var iframeStyle = {
  padding: 0,
  border: 'none',
  width: 980,
  height: 550,
  margin: 0,
  verticalAlign: 'top'
};

function getTempFile(tempFile, cb) {
  if (tempFile === 'blank') {
    return cb('');
  }
  dataCenter.getTempFile({
    filename: tempFile
  }, function (result, xhr) {
    if (!result) {
      return util.showSystemError(xhr);
    }
    if (result.em) {
      message.error(result.em);
      if (result.ec) {
        return;
      }
    }
    cb(result.value || '');
    if (result.forbidden) {
      message.warn('Without a username and password for Whistle, local non-temporary files cannot be accessed');
    }
  });
}

var EditorDialog = React.forwardRef(function EditorDialog(props, ref) {
  var editorDialogRef = React.useRef(null);
  var iframeRef = React.useRef(null);
  var readLocalFileRef = React.useRef(null);
  var readLocalFileFormRef = React.useRef(null);
  var textareaRef = React.useRef(null);
  var hideDialogRef = React.useRef(true);
  var readingRef = React.useRef(false);
  var keyNameRef = React.useRef(null);
  var tempFileRef = React.useRef(null);
  var fileElemRef = React.useRef(null);
  var rulesItemRef = React.useRef(null);
  var propsRef = React.useRef(props);
  propsRef.current = props;

  var _React$useState = React.useState({}),
      state = _React$useState[0],
      setState = _React$useState[1];

  var stateRef = React.useRef(state);
  stateRef.current = state;

  var hide = React.useCallback(function () {
    editorDialogRef.current.hide();
    hideDialogRef.current = true;
  }, []);

  var getValue = React.useCallback(function () {
    var value = textareaRef.current ? textareaRef.current.value : stateRef.current.value;
    return value || '';
  }, []);

  var formatValue = React.useCallback(function () {
    var textarea = textareaRef.current;
    try {
      var val = textarea.value.trim();
      if (val[0] === '{' || val[0] === '[') {
        var formattedVal = JSON.stringify(JSON.parse(val), null, '  ');
        if (textarea.value !== formattedVal) {
          textarea.value = formattedVal;
        }
      }
    } catch (e) {
      message.error(e.message);
    }
  }, []);

  var onSave = React.useCallback(function (base64) {
    var isBase64 = typeof base64 === 'string';
    var value = isBase64 ? base64 : getValue();
    if (!isBase64 && !stateRef.current.isTempFile) {
      dataCenter.values.add({
        name: keyNameRef.current,
        value: value
      }, function (data, xhr) {
        if (data && data.ec === 0) {
          events.trigger('addNewValuesFile', {
            filename: keyNameRef.current,
            data: value,
            update: true
          });
          hide();
        } else {
          util.showSystemError(xhr);
        }
      });
      return;
    }
    var params = { clientId: dataCenter.getPageId() };
    params[isBase64 ? 'base64' : 'value'] = value;
    dataCenter.createTempFile(JSON.stringify(params), function (result, xhr) {
      if (!result || result.ec !== 0) {
        return util.showSystemError(xhr);
      }
      var elem = fileElemRef.current;
      var line = elem.closest('.CodeMirror-line')[0];
      var list = elem.closest('.CodeMirror-code').find('.CodeMirror-line');
      var index = 0;
      for (var i = 0, len = list.length; i < len; i++) {
        if (list[i] === line) {
          index = i;
          break;
        }
      }
      var text = elem.text();
      var newText;
      var tempFile = tempFileRef.current;
      if (tempFile) {
        var suffix = tempFile.lastIndexOf('.');
        if (suffix === -1) {
          newText = text.replace('temp/' + tempFile, result.filepath);
        } else {
          newText = text.replace(tempFile.substring(0, suffix), result.filepath);
          if (newText.indexOf('://') === -1) {
            newText = 'file://' + newText;
          }
        }
      } else {
        newText = text.replace(/temp(\.[\w-]+)?$/, result.filepath + '$1');
      }
      var rulesText = rulesItemRef.current.value.split(/\r\n|\r|\n/).map(function(l, i) {
        if (i === index) {
          l = l.trim().split(/\s+/).map(function(part) {
            return part === text ? newText : part;
          }).join(' ');
        }
        return l;
      }).join('\n');
      var filename = rulesItemRef.current.name;
      dataCenter.rules.add(
        {
          name: filename,
          value: rulesText,
          selected: rulesItemRef.current.selected ? '1' : ''
        },
        function (result, xhr) {
          if (result && result.ec === 0) {
            events.trigger('addNewRulesFile', {
              filename: filename,
              data: rulesText,
              update: true
            });
            hide();
          } else {
            util.showSystemError(xhr);
          }
        }
      );
    });
  }, []);

  var readFile = React.useCallback(function (file) {
    readingRef.current = true;
    util.readFile(file, function (data) {
      readingRef.current = false;
      onSave(util.bytesToBase64(data));
    });
  }, []);

  var show = React.useCallback(function (data) {
    hideDialogRef.current = false;
    setState(function (prev) { return Object.assign({}, prev, data); });
    var textarea = textareaRef.current;
    if (propsRef.current.textEditor && textarea) {
      textarea.value = (data && data.value) || '';
      setTimeout(function() {
        textarea.focus();
      }, 600);
    }
    editorDialogRef.current.show();
  }, []);

  var onChange = React.useCallback(function (e) {
    setState(function (prev) { return Object.assign({}, prev, { value: e.target.value }); });
  }, []);

  var onConfirm = React.useCallback(function () {
    var result = propsRef.current.onConfirm(getValue());
    if (result !== false) {
      hide();
    }
  }, []);

  var clearValue = React.useCallback(function () {
    textareaRef.current.value = '';
  }, []);

  var onUpload = React.useCallback(function () {
    if (!readingRef.current) {
      readLocalFileRef.current.click();
    }
  }, []);

  var readLocalFile = React.useCallback(function () {
    var form = new FormData(readLocalFileFormRef.current);
    var file = form.get('localFile');
    if (file.size > MAX_LEN) {
      return win.alert('Total file size must not exceed 10MB');
    }
    readFile(file);
    readLocalFileRef.current.value = '';
  }, []);

  React.useEffect(function () {
    if (!propsRef.current.textEditor) {
      return;
    }
    var onUploadTempFile = function (_, file) {
      readFile(file);
    };
    events.on('uploadTempFile', onUploadTempFile);

    var iframe = iframeRef.current;
    var initTextArea = function() {
      var textarea = iframe.contentWindow.document.querySelector('textarea');
      var style = textarea && textarea.style;
      textareaRef.current = textarea;
      if (style) {
        style.resize = 'none';
        style.width = iframeStyle.width + 'px';
        style.height = iframeStyle.height + 'px';
        style.padding = '5px';
        style.border = '1px solid var(--c-border, #ccc)';
        style.borderRadius = '3px';
        textarea.maxLength = MAX_LEN;
        textarea.placeholder = propsRef.current.placeholder || 'Enter text';
        textarea.onkeydown = function(e) {
          if ((e.ctrlKey || e.metaKey) && e.keyCode === 83) {
            e.preventDefault();
            propsRef.current.textEditor && onSave();
          }
          util.handleFormat(e, formatValue);
          util.handleTab(e);
        };
      }
    };
    iframe.onload = initTextArea;
    initTextArea();

    var onShowEditorDialog;
    if (propsRef.current.standalone) {
      onShowEditorDialog = function (_, data, elem) {
        if (data.name) {
          var item = dataCenter.valuesModal.get(data.name);
          var value = item && item.value || '';
          keyNameRef.current = data.name;
          show({
            value: value,
            title: item ? 'Update value for key \'' + data.name + '\' in Values' : 'Create a new key \'' + data.name + '\' to Values',
            isTempFile: false
          });
        } else {
          var rulesItem = elem && dataCenter.rulesModal.get(data.ruleName);
          if (rulesItem) {
            var tempFile = data.tempFile;
            tempFileRef.current = tempFile;
            fileElemRef.current = elem;
            rulesItemRef.current = rulesItem;
            tempFile = tempFile || 'blank';
            var isBlank = tempFile === 'blank' || /[\\/]/.test(tempFile);
            getTempFile(tempFile, function(value) {
              show({
                value: value,
                title: (isBlank ? 'Create' : 'Modify') + ' temp file' + (isBlank ? '' : ' (temp/' + tempFile + ')'),
                isTempFile: true
              });
            });
          }
        }
      };
      events.on('showEditorDialog', onShowEditorDialog);
    }

    return function () {
      events.off('uploadTempFile', onUploadTempFile);
      if (onShowEditorDialog) {
        events.off('showEditorDialog', onShowEditorDialog);
      }
    };
  }, []);

  React.useImperativeHandle(ref, function () {
    return {
      show: show,
      hide: hide
    };
  }, []);

  var value = state.value;
  var title = props.title || state.title;
  var textEditor = props.textEditor;
  var showUploadBtn = textEditor && !props.onConfirm;

  return (
    <Dialog ref={editorDialogRef} wstyle={'w-editor-dialog' + (textEditor ? ' w-big-editor-dialog' : '') +
    (showUploadBtn ? ' w-show-upload-temp-file' : '')}>
      <div className="modal-header">
        <h4>{title || 'Edit copied text'}</h4>
        <CloseBtn />
      </div>
      <div className="modal-body">
        {
          textEditor ? <div className="w-mock-action">
            {props.hideFormat ? null : <a onClick={formatValue}>Format</a>}
            <a onClick={clearValue}>Clear</a>
          </div> : null
        }
        {
          textEditor ? <div className="w-fake-iframe w-fix-drag"><iframe ref={iframeRef} data-type="fake"
            src={fakeIframe} onLoad={dataCenter.handleIframeLoad} style={iframeStyle}/></div> :
            <textarea onChange={onChange} value={value} />
        }
      </div>
      {textEditor ? <div className="modal-footer">
        <button
          type="button"
          className="btn btn-secondary"
          data-bs-dismiss="modal"
        >
          Cancel
        </button>
        {props.onConfirm ? null : <button
          type="button"
          className="btn btn-info"
          onClick={onUpload}
        >
          <Icon name="folder-open" />
          Upload
        </button>}
        <button
          type="button"
          className="btn btn-primary"
          onClick={props.onConfirm ? onConfirm : onSave}
        >
          {props.onConfirm ? 'Confirm' : 'Save'}
        </button>
      </div> : <div className="modal-footer">
        <button
          type="button"
          className="btn btn-secondary"
          data-bs-dismiss="modal"
        >
          Close
        </button>
        <button
          type="button"
          data-bs-dismiss="modal"
          className="btn btn-primary w-copy-text-with-tips"
          data-clipboard-text={state.value}
          disabled={!value}
        >
          Copy
        </button>
      </div>}
      <form
        ref={readLocalFileFormRef}
        encType="multipart/form-data"
        style={{ display: 'none' }}
      >
        <input
          ref={readLocalFileRef}
          onChange={readLocalFile}
          type="file"
          name="localFile"
        />
      </form>
    </Dialog>
  );
});

module.exports = EditorDialog;
