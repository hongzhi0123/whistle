require('../css/import-dialog.css');
var React = require('react');
var Dialog = require('./dialog');
var dataCenter = require('./data-center');
var util = require('./util');
var events = require('./events');
var message = require('./message');
var EditorDialog = require('./editor-dialog');
var parseCurl = require('./parse-curl');
var Icon = require('./icon');
var CloseBtn = require('./close-btn');

function getAccept(name) {
  if (name === 'network') {
    return '.txt,.json,.saz,.har';
  }
  if (name === 'console' || name === 'server') {
    return '.log';
  }
  if (name === 'composer') {
    return '.txt,.json,.har';
  }
  return '.txt,.json';
}

function parseJson(text) {
  if (text[0] !== '{' && text[0] !== '[') {
    return;
  }
  try {
    return JSON.parse(text);
  } catch(e) {}
}

var ImportDialog = React.forwardRef(function ImportDialog(_, ref) {
  var importDialogRef = React.useRef(null);
  var inputRef = React.useRef(null);
  var importFileRef = React.useRef(null);
  var editorDialogRef = React.useRef(null);

  var _React$useState = React.useState({}),
      state = _React$useState[0],
      setState = _React$useState[1];

  var stateRef = React.useRef(state);
  stateRef.current = state;

  var hide = React.useCallback(function () {
    importDialogRef.current.hide();
  }, []);

  var handleFile = React.useCallback(function (file) {
    if (file) {
      hide();
      events.trigger(stateRef.current.name + 'ImportFile', [file]);
    }
  }, []);

  var show = React.useCallback(function (name) {
    importDialogRef.current.show();
    setTimeout(function () {
      var input = inputRef.current;
      input.focus();
      input.select();
    }, 500);
    name = name || 'network';
    setState({
      name: name,
      accept: getAccept(name),
      importCURL: name === 'composer',
      title: util.getDialogTitle(name)
    });
  }, []);

  var showService = React.useCallback(function () {
    util.showService(stateRef.current.name + '/history');
  }, []);

  var importRemoteUrl = React.useCallback(function (e) {
    if (e && e.type !== 'click' && e.keyCode !== 13) {
      return;
    }
    var input = inputRef.current;
    var url = input.value.trim();
    if (!url) {
      message.error('The url or file path is required');
      input.value = '';
      input.focus();
      return;
    }
    dataCenter.getRemoteData(url, function (_, data) {
      if (data) {
        hide();
        events.trigger(stateRef.current.name + 'ImportData', [data]);
      }
    });
  }, []);

  var uploadFile = React.useCallback(function () {
    var fileInput = importFileRef.current;
    handleFile(fileInput.files[0]);
    importFileRef.current.value = '';
  }, []);

  var selectFile = React.useCallback(function () {
    importFileRef.current.click();
  }, []);

  var importCURL = React.useCallback(function (text) {
    text = text.trim();
    if (!text) {
      message.error('The text is required');
      return false;
    }
    try {
      var result = parseJson(text) || parseCurl(text);
      if (!result || !result.url) {
        message.error('Not cURL text');
        return false;
      }
      result.isHexText = false;
      result.headers = util.objectToString(result.headers);
      events.trigger('setComposerData', [result]);
    } catch (e) {
      message.error(e.message);
      return false;
    }
  }, []);

  var showImportCURL = React.useCallback(function () {
    editorDialogRef.current.show();
  }, []);

  React.useEffect(function () {
    var onImportFile = function (_, file) {
      handleFile(file);
    };
    events.on('importFile', onImportFile);
    return function () {
      events.off('importFile', onImportFile);
    };
  }, []);

  React.useImperativeHandle(ref, function () {
    return {
      show: show,
      hide: hide
    };
  }, []);

  return (
    <Dialog ref={importDialogRef} wstyle="w-ie-dialog w-import-dialog">
      <div className="modal-header">
        <h4>{state.title}</h4>
        <CloseBtn />
      </div>
      <div className="modal-body">
        <input
          ref={inputRef}
          maxLength="2048"
          onKeyDown={importRemoteUrl}
          placeholder="Enter url or file path"
        />
      </div>
      <div className="modal-footer">
        <button
          type="button"
          className="btn btn-secondary"
          data-bs-dismiss="modal"
        >
          Cancel
        </button>
        {
          state.importCURL ? <button
            type="button"
            className="btn btn-secondary"
            data-bs-dismiss="modal"
            onClick={showImportCURL}
          >
            <Icon name="file" />
          Import cURL
          </button> : null
        }
        {dataCenter.whistleId ? <button
          type="button"
          className="btn btn-warning"
          data-bs-dismiss="modal"
          onClick={showService}
        >
          <Icon name="cloud" />
          Import From Service
        </button> : null}
        <button
          type="button"
          className="btn btn-info"
          onClick={selectFile}
        >
          <Icon name="folder-open" />
          Upload
        </button>
        <button
          type="button"
          className="btn btn-primary w-fmt-btn"
          onMouseDown={util.preventBlur}
          onClick={importRemoteUrl}
        >
          Import
        </button>
      </div>
      <form
        encType="multipart/form-data"
        style={{ display: 'none' }}
      >
        <input
          ref={importFileRef}
          onChange={uploadFile}
          name="fileInput"
          type="file"
          accept={state.accept}
        />
      </form>
      <EditorDialog ref={editorDialogRef} title="Import cURL" hideFormat="1" placeholder="Enter cURL text"
        textEditor onConfirm={importCURL} />
    </Dialog>
  );
});

module.exports = ImportDialog;
