require('../css/json-viewer.css');
require('react-json-view-lite/dist/index.css');
var React = require('react');
var { useState, useEffect, useRef, useCallback } = require('react');
var $ = require('jquery');
var TextView = require('./textview');
var CopyBtn = require('./copy-btn');
var message = require('./message');
var ContextMenu = require('./context-menu');
var win = require('./win');
var Tips = require('./panel-tips');

var JSONTree = require('./components/react-json-tree');
var dataCenter = require('./data-center');
var util = require('./util');
var events = require('./events');
var MAX_LENGTH = 1024 * 16;
var STR_SELECTOR = 'span[style="color: var(--c-jb);"]';
var LINK_RE = /^"(https?:)?(\/\/[^/]\S+)"$/i;
var contextMenuList = [
  { name: 'Copy Object' },
  { name: 'Expand All' },
  { name: 'Collapse All' }
];
var SEARCH_MENU = [{name: 'Search Object'}];
var KEY_PATH = ['root'];

function compare(a, b) {
  return a > b ? 1 : -1;
}

var JsonViewer = (props) => {
  var [state, setState] = useState({ lastData: {} });
  var [viewSource, setViewSource] = useState(false);
  var [showNameInput, setShowNameInput] = useState(false);
  var [showDownloadInput, setShowDownloadInput] = useState(false);
  var [expandedStatus, setExpandedStatus] = useState(0);
  var [shouldExpandNode, setShouldExpandNode] = useState(() => () => false);

  var nameInputRef = useRef(null);
  var jsonViewerRef = useRef(null);
  var filenameRef = useRef(null);
  var contentRef = useRef(null);
  var downloadFormRef = useRef(null);
  var contextMenuRef = useRef(null);

  var getCurStr = useCallback(() => {
    var data = props.data;
    return data && data.str;
  }, [props.data]);

  var preventBlur = (e) => {
    e.target.nodeName != 'INPUT' && e.preventDefault();
  };

  var edit = () => {
    var str = getCurStr();
    if (str) {
      util.openEditor(str);
    }
  };

  var onContextMenu = (e) => {
    var isDialog = props.dialog;
    var data = props.data || {};
    var ctxMenu = util.getMenuPosition(e, 110, isDialog ? 90 : 120);
    contextMenuList[0].copyText = data.str || '';
    ctxMenu.list = isDialog ? contextMenuList : contextMenuList.concat(SEARCH_MENU);
    if (contextMenuRef.current) {
      contextMenuRef.current.show(ctxMenu);
    }
    e.preventDefault();
  };

  var onClickContextMenu = (action) => {
    if (action === 'Expand All') {
      expandAll();
    } else if (action === 'Collapse All') {
      collapseAll();
    } else if (action === 'Search Object') {
      search();
    }
  };

  var search = () => {
    var str = getCurStr();
    if (str) {
      events.trigger('showJsonViewDialog', str);
    }
  };

  var showMockDialog = (e) => {
    var reqData = props.reqData;
    if (reqData) {
      return events.trigger('showMockDialog', {
        type: props.reqType,
        item: reqData
      });
    }
    showNameInputHandler(e);
  };

  var showNameInputHandler = (e) => {
    setShowNameInput(true);
    setShowDownloadInput(/w-download/.test(e.target.className));

    setTimeout(() => {
      var nameInput = nameInputRef.current;
      var defaultName = !nameInput.value && props.defaultName;
      if (defaultName) {
        nameInput.value = defaultName;
      }
      nameInput.select();
      nameInput.focus();
    }, 0);
  };

  var hideNameInput = () => {
    setShowNameInput(false);
    setTimeout(() => {
      var nameInput = nameInputRef.current;
      var defaultName = props.defaultName;
      if (defaultName === nameInput.value) {
        nameInput.value = '';
      }
    }, 0);
  };

  var submit = (e) => {
    if (e.keyCode != 13 && e.type != 'click') {
      return;
    }
    var modal = dataCenter.valuesModal;
    if (!modal) {
      return;
    }
    var target = nameInputRef.current;
    var name = target.value.trim();

    if (showDownloadInput) {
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
    var handleSubmit = function (sure) {
      if (!sure) {
        return;
      }
      var value = (lastDataRef.current.str || '').replace(/\r\n|\r/g, '\n');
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
  };

  var download = () => {
    var target = nameInputRef.current;
    var name = target.value.trim();
    target.value = '';
    var data = props.data || {};
    filenameRef.current.value = name;
    contentRef.current.value = data.str || '';
    downloadFormRef.current.submit();
    hideNameInput();
  };

  var toggle = () => {
    setViewSource(prev => !prev);
  };

  var expandAll = () => {
    var newExpandedStatus = expandedStatus + 1;
    setExpandedStatus(newExpandedStatus);
    setShouldExpandNode(() => () => newExpandedStatus);
  };

  var collapseAll = () => {
    var newExpandedStatus = expandedStatus ? false : (expandedStatus === false ? 0 : false);
    setExpandedStatus(newExpandedStatus);
    setShouldExpandNode(() => () => newExpandedStatus);
  };

  useEffect(() => {
    var viewer = $(jsonViewerRef.current);
    viewer
      .on('mouseenter', STR_SELECTOR, function (e) {
        if (!(e.ctrlKey || e.metaKey)) {
          return;
        }
        var elem = $(this);
        if (LINK_RE.test(elem.text())) {
          elem.addClass('w-is-link');
        }
      })
      .on('mouseleave', STR_SELECTOR, function () {
        $(this).removeClass('w-is-link');
      })
      .on('mousedown', STR_SELECTOR, function (e) {
        if (!(e.ctrlKey || e.metaKey)) {
          return;
        }
        var elem = $(this);
        if (LINK_RE.test(elem.text())) {
          window.open((RegExp.$1 || 'http:') + RegExp.$2);
        }
      });

    // Cleanup event listeners when component unmounts
    return () => {
      viewer.off('mouseenter', STR_SELECTOR)
             .off('mouseleave', STR_SELECTOR)
             .off('mousedown', STR_SELECTOR);
    };
  }, []);

  var stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  var lastDataRef = useRef({});

  useEffect(() => {
    if (props.data) {
      lastDataRef.current = props.data;
    }
  }, [props.data]);

  var viewSourceState = state.viewSource || viewSource;
  var data = props.data;
  var tips = props.tips;
  var className = 'fill v-box w-props-wrap w-json-viewer';
  var noData = !data;
  if (noData) {
    data = lastDataRef.current || {};
    if (tips) {
      return <div className={className + (props.hide ? ' hide' : '')}><Tips data={tips} /></div>;
    }
  }
  var value = data.str || '';
  if (value && viewSourceState) {
    var exceed = value.length - MAX_LENGTH;
    if (exceed > 512) {
      value =
        value.substring(0, MAX_LENGTH) +
        '...\r\n\r\n(' +
        exceed +
        ' characters left, you can click on the ViewAll button in the upper right corner to view all)\r\n';
    }
  }

  return (
    <div
      className={className + (noData || props.hide ? ' hide' : '')}
    >
      <Tips data={tips} />
      <div className="w-textarea-bar">
        <CopyBtn value={data.str} />
        <a
          onDoubleClick={download}
          onClick={showNameInputHandler}
          draggable="false"
        >
          Download
        </a>
        <a style={{display: dataCenter.hideMockMenu ? 'none' : null}} className="w-add" onClick={showMockDialog} draggable="false">
          { props.reqData ? 'Mock' : '+Key' }
        </a>
        {viewSourceState ? (
          <a onClick={edit} draggable="false">
            ViewAll
          </a>
        ) : (props.dialog ? undefined : <a onClick={search} draggable="false">
              Search
        </a>)}
        <a onClick={toggle}>
          {viewSourceState ? 'Text' : 'JSON'}
        </a>
        <div
          onMouseDown={preventBlur}
          style={{ display: showNameInput ? 'block' : 'none' }}
          className="w-shadow w-textarea-input"
        >
          <input
            ref={nameInputRef}
            onKeyDown={submit}
            onBlur={hideNameInput}
            type="text"
            maxLength="64"
            placeholder={
              showDownloadInput ? 'Enter filename' : 'Enter key name'
            }
          />
          <button
            type="button"
            onClick={submit}
            className="btn btn-primary"
          >
            {showDownloadInput ? 'OK' : '+Key'}
          </button>
        </div>
        <form
          ref={downloadFormRef}
          action="cgi-bin/download"
          style={{ display: 'none' }}
          method="post"
          target="downloadTargetFrame"
        >
          <input ref={filenameRef} name="filename" type="hidden" />
          <input ref={contentRef} name="content" type="hidden" />
        </form>
      </div>
      <TextView
        className={'fill w-json-viewer-str' + (viewSourceState ? '' : ' hide')}
        value={value}
      />
      <div
        ref={jsonViewerRef}
        onContextMenu={onContextMenu}
        className={'fill w-json-viewer-tree' + (viewSourceState ? ' hide' : '')}
      >
        <JSONTree keyPath={props.keyPath || KEY_PATH} data={data.json} sortObjectKeys={compare} shouldExpandNode={shouldExpandNode}
          expandAll={expandAll} collapseAll={collapseAll} onSearch={props.dialog ? null : search} />
      </div>
      <ContextMenu onClick={onClickContextMenu} ref={contextMenuRef} />
    </div>
  );
};

module.exports = JsonViewer;
