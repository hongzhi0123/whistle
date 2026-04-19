require('../css/textarea.css');
var React = require('react');
var TextView = require('./textview');
var CopyBtn = require('./copy-btn');
var util = require('./util');
var dataCenter = require('./data-center');
var message = require('./message');
var win = require('./win');
var events = require('./events');
var Tips = require('./panel-tips');
var Icon = require('./icon');

var MAX_LENGTH = 1024 * 6;

var Textarea = React.memo(function Textarea(props) {
  var stateRef = React.useRef({ showNameInput: false, showDownloadInput: false });
  var nameInputRef = React.useRef(null);
  var downloadFormRef = React.useRef(null);
  var filenameRef = React.useRef(null);
  var typeRef = React.useRef(null);
  var headersRef = React.useRef(null);
  var contentRef = React.useRef(null);
  var propsRef = React.useRef(props);
  propsRef.current = props;
  var forceUpdate = React.useReducer(function (x) { return x + 1; }, 0)[1];

  var preventBlur = React.useCallback(function (e) {
    e.target.nodeName != 'INPUT' && e.preventDefault();
  }, []);

  var edit = React.useCallback(function () {
    util.openEditor(propsRef.current.value);
  }, []);

  var hideNameInput = React.useCallback(function () {
    stateRef.current.showNameInput = false;
    forceUpdate();
    setTimeout(function () {
      var nameInput = nameInputRef.current;
      if (nameInput) {
        var defaultName = propsRef.current.defaultName;
        if (defaultName === nameInput.value) {
          nameInput.value = '';
        }
      }
    }, 0);
  }, []);

  var download = React.useCallback(function () {
    var target = nameInputRef.current;
    var name = target.value.trim();
    target.value = '';
    var curProps = propsRef.current;
    var base64 = curProps.base64;
    filenameRef.current.value = name;
    typeRef.current.value = base64 ? 'base64' : '';
    headersRef.current.value = curProps.headers || '';
    contentRef.current.value =
      base64 != null ? base64 : curProps.value || '';
    downloadFormRef.current.submit();
    hideNameInput();
  }, []);

  var submit = React.useCallback(function (e) {
    if (e.keyCode != 13 && e.type != 'click') {
      return;
    }
    var modal = dataCenter.valuesModal;
    if (!modal) {
      return;
    }
    var target = nameInputRef.current;
    var name = target.value.trim();
    if (stateRef.current.showDownloadInput) {
      download();
      return;
    }
    if (!name) {
      message.error('The key is required');
      return;
    }

    if (/\s/.test(name)) {
      message.error('Spaces are not allowed in the key');
      return;
    }
    var curProps = propsRef.current;
    var handleSubmit = function (sure) {
      if (!sure) {
        return;
      }
      var value = (curProps.value || '').replace(/\r\n|\r/g, '\n');
      dataCenter.values.add({ name: name, value: value }, function (data, xhr) {
        if (data && data.ec === 0) {
          modal.add(name, value);
          target.value = '';
          target.blur();
        } else {
          util.showSystemError(xhr);
        }
      });
    };
    if (!modal.exists(name)) {
      return handleSubmit(true);
    }
    win.confirm(
      'The key \'' + name + '\' is already in use. Overwrite?',
      handleSubmit
    );
  }, []);

  var showNameInput = React.useCallback(function (e) {
    stateRef.current.showDownloadInput = /w-download/.test(e.target.className);
    stateRef.current.showNameInput = true;
    forceUpdate();
    setTimeout(function () {
      var nameInput = nameInputRef.current;
      if (nameInput) {
        var defaultName = !nameInput.value && propsRef.current.defaultName;
        if (defaultName) {
          nameInput.value = defaultName;
        }
        nameInput.select();
        nameInput.focus();
      }
    }, 0);
  }, []);

  var showMockDialog = React.useCallback(function (e) {
    var curProps = propsRef.current;
    var reqData = curProps.reqData;
    if (reqData) {
      return events.trigger('showMockDialog', {
        type: curProps.reqType,
        item: reqData
      });
    }
    showNameInput(e);
  }, []);

  var value = props.value || '';
  var exceed = value.length - MAX_LENGTH;
  if (exceed > 512) {
    value = value.substring(0, MAX_LENGTH) +
      '...\r\n\r\n(' +
      exceed +
      ' characters remaining (click View All in top-right corner)\r\n';
  }
  var isHexView = props.isHexView;
  var st = stateRef.current;
  return (
    <div
      className={
        'fill v-box w-textarea' +
        (props.hide ? ' hide' : '')
      }
    >
      <Tips data={props.tips} />
      <div className={'w-textarea-bar' + (value ? '' : ' hide')}>
        {props.reqType === 'reqRaw' ? <a onClick={props.onEdit}>
          <Icon name="send" />
          Edit
        </a> : undefined}
        <CopyBtn value={props.value} />
        {isHexView ? (
          <CopyBtn name="AsHex" value={util.getHexText(props.value)} />
        ) : undefined}
        <a
          onDoubleClick={download}
          onClick={showNameInput}
          draggable="false"
        >
          Download
        </a>
        <a style={{display: dataCenter.hideMockMenu ? 'none' : null}} className="w-add" onClick={showMockDialog} draggable="false">
          { props.reqData ? 'Mock' : '+Key' }
        </a>
        <a onClick={edit} draggable="false">
          ViewAll
        </a>
        <div
          onMouseDown={preventBlur}
          style={{ display: st.showNameInput ? 'block' : 'none' }}
          className="w-shadow w-textarea-input"
        >
          <input
            ref={nameInputRef}
            onKeyDown={submit}
            onBlur={hideNameInput}
            type="text"
            maxLength="64"
            placeholder={
              st.showDownloadInput
                ? 'Enter filename'
                : 'Enter key name'
            }
          />
          <button
            type="button"
            onClick={submit}
            className="btn btn-primary"
          >
            {st.showDownloadInput ? 'OK' : '+Key'}
          </button>
        </div>
      </div>
      <TextView className={props.className || ''} value={value} />
      <form
        ref={downloadFormRef}
        action="cgi-bin/download"
        style={{ display: 'none' }}
        method="post"
        target="downloadTargetFrame"
      >
        <input ref={filenameRef} name="filename" type="hidden" />
        <input ref={typeRef} name="type" type="hidden" />
        <input ref={headersRef} name="headers" type="hidden" />
        <input ref={contentRef} name="content" type="hidden" />
      </form>
    </div>
  );
}, function (prevProps, nextProps) {
  var hide = util.getBool(prevProps.hide);
  var nextHide = util.getBool(nextProps.hide);
  if (hide !== nextHide || !prevProps.value) {
    return false;
  }
  if (hide) {
    return true;
  }
  return prevProps.value === nextProps.value;
});

module.exports = Textarea;
