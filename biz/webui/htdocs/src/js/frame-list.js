var React = require('react');
var $ = require('jquery');
var util = require('./util');
var FilterInput = require('./filter-input');
var DropDown = require('./dropdown');
var dataCenter = require('./data-center');
var RecordBtn = require('./record-btn');
var ContextMenu = require('./context-menu');
var Icon = require('./icon');
var BackToBottomBtn = require('./back-to-bottom-btn');

var SEND_PERATORS = [
  {
    value: 0,
    icon: 'arrow-right',
    text: 'Send'
  },
  {
    value: 1,
    icon: 'arrow-right',
    text: 'Pause'
  },
  {
    value: 2,
    icon: 'arrow-right',
    text: 'Ignore'
  }
];
var RECEIVE_PERATORS = [
  {
    value: 0,
    icon: 'arrow-left',
    text: 'Receive'
  },
  {
    value: 1,
    icon: 'arrow-left',
    text: 'Pause'
  },
  {
    value: 2,
    icon: 'arrow-left',
    text: 'Ignore'
  }
];

var contextMenuList = [
  { name: 'Copy' },
  { name: 'Replay' },
  { name: 'Edit' },
  { name: 'Abort' },
  { name: 'Clear' }
];

var COMPRESSED_ERR = 'invalid compressed data';
var isClosed = function(reqData) {
  if (reqData.closed) {
    return reqData.lastErr !== COMPRESSED_ERR;
  }
  return reqData.err && reqData.err !== COMPRESSED_ERR;
};

function FrameList(props) {
  var _React$useState = React.useState({}),
      setState = _React$useState[1];

  var containerRef = React.useRef(null);
  var contentRef = React.useRef(null);
  var recordBtnRef = React.useRef(null);
  var backBtnWrapRef = React.useRef(null);
  var contextMenuRef = React.useRef(null);
  var currentFocusItemRef = React.useRef(null);
  var filterTimerRef = React.useRef(null);
  var atBottomRef = React.useRef(false);
  var keywordRef = React.useRef('');
  var propsRef = React.useRef(props);
  propsRef.current = props;

  function autoRefresh() {
    if (containerRef.current) {
      containerRef.current.scrollTop = 100000000;
    }
  }

  function shouldScrollToBottom() {
    var con = containerRef.current;
    var ctn = contentRef.current;
    var modal = propsRef.current.modal;
    if (!con || !ctn) {
      return false;
    }
    var atBottom = con.scrollTop + con.offsetHeight + 5 > ctn.offsetHeight;
    if (atBottom) {
      modal.update();
      var backEl = backBtnWrapRef.current && backBtnWrapRef.current.firstElementChild;
      if (backEl) {
        backEl.style.display = 'none';
      }
    } else {
      var backEl = backBtnWrapRef.current && backBtnWrapRef.current.firstElementChild;
      if (backEl) {
        backEl.style.display = 'flex';
      }
    }
    return atBottom;
  }

  function clear() {
    propsRef.current.modal.clear();
    setState({});
    if (propsRef.current.onUpdate) {
      propsRef.current.onUpdate();
    }
  }

  function replay() {
    var reqData = propsRef.current.reqData;
    if (!reqData || reqData.closed || reqData.err) {
      autoRefresh();
      return;
    }
    propsRef.current.framesCtx.trigger('replayFrame', propsRef.current.modal.getActive());
  }

  function compose() {
    propsRef.current.framesCtx.trigger('composeFrame', propsRef.current.modal.getActive());
  }

  function checkActive() {
    var reqData = propsRef.current.reqData;
    if (!reqData || reqData.closed || reqData.err) {
      autoRefresh();
      return;
    }
    return reqData;
  }

  function abort() {
    var reqData = propsRef.current.reqData;
    if (!reqData || isClosed(reqData)) {
      return;
    }
    dataCenter.socket.abort(
      {
        reqId: reqData.id
      },
      function (data, xhr) {
        if (!data) {
          util.showSystemError(xhr);
        } else {
          delete reqData.lastErr;
          reqData.closed = true;
          autoRefresh();
          setState({});
        }
      }
    );
  }

  function changeStatus(reqData, option, isSend) {
    var params = {
      reqId: reqData.id
    };
    if (isSend) {
      params.sendStatus = option.value;
    } else {
      params.receiveStatus = option.value;
    }
    dataCenter.socket.changeStatus(params, function (data, xhr) {
      if (!data) {
        util.showSystemError(xhr);
      } else {
        if (isSend) {
          reqData.sendStatus = option.value;
        } else {
          reqData.receiveStatus = option.value;
        }
        setState({});
      }
    });
  }

  function onSendStatusChange(option) {
    var reqData = checkActive();
    if (!reqData) {
      return;
    }
    changeStatus(reqData, option, true);
  }

  function onReceiveStatusChange(option) {
    var reqData = checkActive();
    if (!reqData) {
      return;
    }
    changeStatus(reqData, option);
  }

  function onFilterChange(keyword) {
    propsRef.current.modal.search(keyword);
    clearTimeout(filterTimerRef.current);
    filterTimerRef.current = setTimeout(function () {
      filterTimerRef.current = null;
      keywordRef.current = keyword.trim();
      setState({});
    }, 500);
  }

  function onClear(e) {
    if (e.ctrlKey || e.metaKey) {
      e.stopPropagation();
      if (e.keyCode === 88) {
        if (!util.hasShortcut('clearNetworkFrames')) {
          return;
        }
        clear();
      } else if (e.keyCode === 13) {
        e.stopPropagation();
        if (!util.hasShortcut('replaySelectedFrame')) {
          return;
        }
        replay();
      }
    }
  }

  function handleAction(type) {
    if (type === 'top') {
      if (containerRef.current) {
        containerRef.current.scrollTop = 0;
      }
      return;
    }
    if (type === 'bottom') {
      return autoRefresh();
    }
    var refresh = type === 'refresh';
    var reqData = propsRef.current.reqData;
    if (reqData) {
      if (type === 'pause') {
        reqData.stopRecordFrames = true;
        reqData.pauseRecordFrames = true;
        return;
      }
      reqData.pauseRecordFrames = false;
      reqData.stopRecordFrames = !refresh;
    }
    if (refresh) {
      return autoRefresh();
    }
  }

  function onDragStart(e) {
    var dataId = $(e.target).closest('li').attr('data-id');
    if (!dataId) {
      return;
    }
    e.dataTransfer.setData('frameDataId', dataId);
  }

  function onContextMenu(e) {
    e.preventDefault();
    var frameId = $(e.target).closest('li').attr('data-id');
    var modal = propsRef.current.modal;
    var item = modal.getItem(frameId);
    var hasClosed = !!isClosed(propsRef.current.reqData);
    currentFocusItemRef.current = item;
    contextMenuList[0].disabled = !item;
    contextMenuList[0].copyText = (item && item.data) || '';
    contextMenuList[1].disabled = (!item || hasClosed);
    contextMenuList[2].disabled = !item;
    contextMenuList[3].disabled = hasClosed;
    contextMenuList[4].disabled = !modal.list.length;
    var data = util.getMenuPosition(e, 130, 130);
    data.list = contextMenuList;
    contextMenuRef.current && contextMenuRef.current.show(data);
  }

  function onClickContextMenu(action) {
    var item = currentFocusItemRef.current;
    var framesCtx = propsRef.current.framesCtx;
    currentFocusItemRef.current = null;
    switch (action) {
    case 'Replay':
      item && framesCtx.trigger('replayFrame', item);
      break;
    case 'Edit':
      item && framesCtx.trigger('composeFrame', item);
      break;
    case 'Abort':
      abort();
      break;
    case 'Clear':
      clear();
      break;
    }
  }

  function onDoubleClick() {
    propsRef.current.framesCtx.trigger('toggleFramesInspectors');
  }

  function setContainer(container) {
    containerRef.current = container;
  }

  function setContent(content) {
    contentRef.current = content;
  }

  React.useEffect(function () {
    var framesCtx = propsRef.current.framesCtx;
    framesCtx.on('autoRefreshFrames', autoRefresh);
    framesCtx.on('composeFrameId', function (e, id) {
      var modal = id && propsRef.current.modal;
      var list = modal && modal.list;
      if (list) {
        for (var i = 0, len = list.length; i < len; i++) {
          var frame = list[i];
          if (frame && frame.frameId === id) {
            return framesCtx.trigger('composeFrame', frame);
          }
        }
      }
    });
    framesCtx.on('enableRecordFrame', function () {
      recordBtnRef.current && recordBtnRef.current.enable();
    });
  }, []);

  React.useEffect(function () {
    if (atBottomRef.current) {
      autoRefresh();
    }
    var reqData = propsRef.current.reqData;
    if (reqData) {
      if (reqData.pauseRecordFrames) {
        recordBtnRef.current && recordBtnRef.current.enable('pause');
      } else if (reqData.stopRecordFrames) {
        recordBtnRef.current && recordBtnRef.current.enable('stop');
      } else {
        recordBtnRef.current && recordBtnRef.current.enable();
      }
    }
  });

  // capture before render
  atBottomRef.current = shouldScrollToBottom();

  var reqData = props.reqData || {};
  var onClickFrame = props.onClickFrame;
  var modal = props.modal;
  var keyword = keywordRef.current;
  var activeItem = modal.getActive();
  var list = modal.getList();
  util.socketIsClosed(reqData);
  return (
    <div className="fill v-box w-frames-list">
      <div className="w-frames-action" onMouseDown={util.preventBlur}>
        <RecordBtn
          ref={recordBtnRef}
          onClick={handleAction}
          disabledRecord={reqData.closed}
        />
        <a onClick={clear} className="w-remove-menu" draggable="false">
          <Icon name="remove" />Clear
        </a>
        <a
          onClick={replay}
          className={
            'w-remove-menu' +
            (!activeItem || reqData.closed ? ' w-disabled' : '')
          }
          draggable="false"
        >
          <Icon name="repeat" />Replay
        </a>
        <a
          onClick={compose}
          className={'w-remove-menu' + (activeItem ? '' : ' w-disabled')}
          draggable="false"
        >
          <Icon name="send" />Edit
        </a>
        <a
          onClick={abort}
          className={'w-remove-menu' + (isClosed(reqData) ? ' w-disabled' : '')}
          draggable="false"
        >
          <Icon name="ban-circle" />Abort
        </a>
        <DropDown
          disabled={reqData.closed}
          value={reqData.sendStatus || 0}
          onChange={onSendStatusChange}
          options={SEND_PERATORS}
        />
        <DropDown
          disabled={reqData.closed}
          value={reqData.receiveStatus || 0}
          onChange={onReceiveStatusChange}
          options={RECEIVE_PERATORS}
        />
      </div>
      <div
        tabIndex="0"
        onKeyDown={onClear}
        style={{ background: keyword ? 'var(--b-filtered)' : undefined }}
        onScroll={shouldScrollToBottom}
        ref={setContainer}
        className="fill w-frames-list"
        onContextMenu={onContextMenu}
      >
        <ul ref={setContent} onDragStart={onDragStart}>
          {list.map(function (item) {
            var statusClass = '';
            if (item.closed || item.err || item.isError) {
              reqData.closed = reqData.closed || item.closed;
              reqData.err = item.err || item.data;
              if (item.closed) {
                statusClass = ' w-conn-closed';
              } else {
                statusClass = ' w-conn-error';
              }
              item.title =
                item.title ||
                'Date: ' +
                  util.toLocaleString(new Date(parseInt(item.frameId, 10)));
            }
            if (item.data == null) {
              item.data = util.getBody(item, true);
              if (item.data.length > 500) {
                item.data = item.data.substring(0, 500) + '...';
              }
            }
            if (!item.title && !item.closed) {
              item.title =
                'Date: ' +
                util.toLocaleString(new Date(parseInt(item.frameId, 10))) +
                '\nPath: ' +
                (item.isClient ? 'Client -> Server' : 'Server -> Client');
              if (item.opcode) {
                item.title += '\nOpcode: ' + item.opcode;
                item.title +=
                  '\nType: ' + (item.opcode == 1 ? 'Text' : 'Binary');
              }
              if (item.compressed) {
                item.title += '\nCompressed: ' + (item.compressed ? 'Yes' : 'No');
              }
              if (item.mask) {
                item.title += '\nMask: ' + (item.mask ? 'Yes' : 'No');
              }
              var length = item.length;
              if (length >= 0) {
                item.title += '\nLength: ' + util.formatSize(length, item.unzipLen);
              }
            }
            var icon = 'arrow-left';
            if (item.closed) {
              icon = 'minus-sign';
            } else if (item.isClient) {
              icon = 'arrow-right';
            }
            var notDec = item.notDecompressed && item.compressed;
            return (
              <li
                draggable
                key={item.frameId}
                data-id={item.frameId}
                title={item.title}
                style={{ display: item.hide ? 'none' : undefined }}
                onClick={function () {
                  onClickFrame && onClickFrame(item);
                }}
                onDoubleClick={onDoubleClick}
                className={
                  (item.isClient ? 'w-frames-send' : '') +
                  (item.ignore ? ' w-frames-ignore' : '') +
                  (item.active ? '  w-frames-selected' : '') +
                  (item.opcode == 2 ? ' w-frames-bin' : '') +
                  (notDec ? ' w-not-decompressed' : '') +
                  statusClass
                }
              >
                <Icon name={icon} />
                {notDec ? <em>[Not decompressed]</em> : null}
                {item.data}
              </li>
            );
          })}
        </ul>
      </div>
      <div ref={backBtnWrapRef}>
        <BackToBottomBtn onClick={autoRefresh} />
      </div>
      <FilterInput onChange={onFilterChange} />
      <ContextMenu onClick={onClickContextMenu} ref={contextMenuRef} />
    </div>
  );
}

module.exports = FrameList;
