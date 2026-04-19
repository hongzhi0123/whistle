var $ = require('jquery');
var React = require('react');
var ReactDOM = require('react-dom');
var CodeMirror = require('codemirror');
var message = require('../message');

var SEARCH_OPTIONS = { caseFold: true, multiline: true };
var GUTTER_STYLE = [
  'CodeMirror-linenumbers',
  'CodeMirror-foldgutter',
  'CodeMirror-lint-markers'
];

/**
 * useCodeMirror — Custom hook that wraps CodeMirror instance lifecycle.
 *
 * Replaces the class-based Editor component's instance variable pattern:
 *  - Creates and manages a CodeMirror instance
 *  - Tracks mode, theme, fontSize, readOnly, lineNumbers, lineWrapping, foldGutter
 *  - Manages per-item editing history (history map keyed by active item name)
 *  - Handles auto-complete for rules mode
 *  - Handles search (find next/prev)
 *  - Cleans up resize listeners on unmount
 *
 * @param {Object} options
 * @param {React.MutableRefObject<HTMLElement>} options.containerRef - ref to the DOM element to host CodeMirror
 * @param {Function} [options.onChange]      - Called when editor content changes
 * @param {Function} [options.onFormat]      - Called on Ctrl+Shift+F
 * @param {Function} [options.onInspect]     - Called on Ctrl+Shift+I
 * @param {string}   [options.mode]          - Initial mode (e.g. 'rules', 'javascript', 'css')
 * @param {string}   [options.value]         - Initial value
 * @param {string}   [options.theme]         - CodeMirror theme name (default: 'cobalt')
 * @param {string}   [options.fontSize]      - CSS font size (default: '14px')
 * @param {boolean}  [options.readOnly]      - Initial readOnly state
 * @param {boolean}  [options.lineNumbers]   - Show line numbers
 * @param {boolean}  [options.lineWrapping]  - Enable line wrapping
 * @param {boolean}  [options.foldGutter]    - Enable code folding
 * @param {Object}   [options.modal]         - Modal/list object with getActive() and list[] for history tracking
 * @param {boolean}  [options.hide]          - Whether the editor is currently hidden
 * @param {Function} [options.isRulesMode]   - Returns true if the editor should behave as rules editor
 * @param {Object}   [options.rulesHint]     - The rulesHint module for autocomplete
 * @param {Object}   [options.events]        - The events module for find/updatePlugins
 *
 * @returns {{
 *   editorRef: React.MutableRefObject<CodeMirror.Editor>,
 *   getValue: Function,
 *   setValue: Function,
 *   setMode: Function,
 *   setTheme: Function,
 *   setFontSize: Function,
 *   showLineNumber: Function,
 *   showLineWrapping: Function,
 *   setReadOnly: Function,
 *   setAutoComplete: Function,
 *   setFoldGutter: Function,
 *   setHistory: Function
 * }}
 */
function useCodeMirror(options) {
  var DEFAULT_THEME = 'cobalt';
  var DEFAULT_FONT_SIZE = '14px';
  var FOLD_MODE = ['javascript', 'htmlmixed', 'css'];

  // Stable refs for mutable state that doesn't trigger re-renders
  var editorRef = React.useRef(null);
  var modeRef = React.useRef(null);
  var themeRef = React.useRef(options.theme || DEFAULT_THEME);
  var fontSizeRef = React.useRef(options.fontSize || DEFAULT_FONT_SIZE);
  var showLineNumberRef = React.useRef(options.lineNumbers !== false);
  var readOnlyRef = React.useRef(options.readOnly || false);
  var foldGutterRef = React.useRef(false);
  var valueRef = React.useRef(options.value || '');
  var historyMapRef = React.useRef({});
  var historyKeyRef = React.useRef(null);
  var listLenRef = React.useRef(0);
  var timerRef = React.useRef(null);
  var waitingUpdateRef = React.useRef(false);
  var optionsRef = React.useRef(options);

  // Keep options ref current
  optionsRef.current = options;

  // ---- Public methods (stable references) ----

  var setMode = React.useCallback(function (mode) {
    if (/^(javascript|css|xml|rules|markdown)$/i.test(mode)) {
      mode = RegExp.$1.toLowerCase();
    } else if (/^(js|pac|jsx|json)$/i.test(mode)) {
      mode = 'javascript';
    } else if (/^(html|wtpl)$/i.test(mode)) {
      mode = 'htmlmixed';
    } else if (/^md$/i.test(mode)) {
      mode = 'markdown';
    }
    if (modeRef.current !== mode) {
      modeRef.current = mode;
      var editor = editorRef.current;
      if (editor) {
        editor.setOption('mode', mode);
      }
      if (foldGutterRef.current && editor) {
        editor.setOption('foldGutter', false);
        editor.setOption('foldGutter', true);
      }
    }
  }, []);

  var setValue = React.useCallback(function (value) {
    value = valueRef.current = value == null ? '' : value + '';
    var editor = editorRef.current;
    if (!editor || editor.getValue() == value) {
      return;
    }
    editor.setValue(value);
  }, []);

  var getValue = React.useCallback(function () {
    var editor = editorRef.current;
    return editor ? editor.getValue() : '';
  }, []);

  var setTheme = React.useCallback(function (theme) {
    theme = themeRef.current = theme || DEFAULT_THEME;
    var editor = editorRef.current;
    if (editor) {
      editor.setOption('theme', theme);
    }
  }, []);

  var setFontSize = React.useCallback(function (fontSize) {
    fontSize = fontSizeRef.current = fontSize || DEFAULT_FONT_SIZE;
    var editor = editorRef.current;
    if (editor) {
      var container = optionsRef.current.containerRef && optionsRef.current.containerRef.current;
      if (container) {
        container.style.fontSize = fontSize;
      }
    }
  }, []);

  var showLineNumber = React.useCallback(function (show) {
    show = showLineNumberRef.current = show === false ? false : true;
    var editor = editorRef.current;
    if (editor) {
      editor.setOption('lineNumbers', show);
    }
  }, []);

  var showLineWrapping = React.useCallback(function (show) {
    show = show === false ? false : true;
    var editor = editorRef.current;
    if (editor) {
      editor.setOption('lineWrapping', show);
    }
  }, []);

  var setReadOnly = React.useCallback(function (readOnly) {
    readOnly = readOnlyRef.current =
      readOnly === false || readOnly === 'false' ? false : true;
    var editor = editorRef.current;
    if (editor) {
      editor.setOption('readOnly', readOnly);
    }
  }, []);

  var setFoldGutter = React.useCallback(function (foldGutter) {
    var opts = optionsRef.current;
    if (opts.mode === 'rules') {
      return;
    }
    foldGutter = foldGutter !== false && FOLD_MODE.indexOf(modeRef.current) !== -1;
    var editor = editorRef.current;
    if (foldGutterRef.current !== foldGutter && editor) {
      foldGutterRef.current = foldGutter;
      editor.setOption('foldGutter', foldGutter);
      editor.setOption('gutters', foldGutter ? GUTTER_STYLE : []);
    }
  }, []);

  var setHistory = React.useCallback(function (init, history) {
    var opts = optionsRef.current;
    var modal = opts.modal;
    if (!modal) {
      return;
    }
    var activeItem = modal.getActive();
    var list = modal.list;
    var len = list.length;
    var map = historyMapRef.current;
    if (!len) {
      historyMapRef.current = {};
      map = historyMapRef.current;
    } else if (len !== listLenRef.current) {
      Object.keys(map).forEach(function (key) {
        if (list.indexOf(key) === -1) {
          delete map[key];
        }
      });
    }
    listLenRef.current = len;
    if (!activeItem) {
      return;
    }
    var name = activeItem.name;
    var editor = editorRef.current;
    if (init) {
      historyKeyRef.current = name;
      editor.clearHistory();
    } else {
      if (historyKeyRef.current !== name) {
        map[historyKeyRef.current] = history;
        historyKeyRef.current = name;
        editor.clearHistory();
        if (map[name]) {
          editor.setHistory(map[name]);
          delete map[name];
        }
      }
    }
  }, []);

  var setAutoComplete = React.useCallback(function () {
    var opts = optionsRef.current;
    var isRules = opts.isRulesMode ? opts.isRulesMode() : (opts.mode === 'rules');
    var rulesHint = opts.rulesHint;
    var option = isRules && !opts.readOnly && rulesHint ? rulesHint.getExtraKeys() : {};
    if (!/\(Macintosh;/i.test(window.navigator.userAgent)) {
      option['Ctrl-F'] = 'findPersistent';
    }
    option['Cmd-F'] = 'findPersistent';
    var editor = editorRef.current;
    if (!editor) {
      return;
    }
    editor.setOption('extraKeys', option);
    editor.off('keyup', handleKeyUp);
    if (isRules) {
      editor.on('keyup', handleKeyUp);
    }
  }, []);

  // Internal: handle keyup for autocomplete throttling
  function handleKeyUp(_, e) {
    clearTimeout(timerRef.current);
    var _byDelete = e.keyCode === 8;
    if (_byDelete || e.keyCode === 13) {
      var editor = editorRef.current;
      timerRef.current = setTimeout(function () {
        var selector = document.querySelector
          ? document.querySelector('.CodeMirror-hints')
          : $('.CodeMirror-hints').length;
        if (!selector) {
          editor._byDelete = true;
          editor._byEnter = !_byDelete;
          editor.execCommand('autocomplete');
        }
      }, 300);
    }
  }

  // ---- Initialise / re-init logic (mirrors _init method) ----

  var _init = React.useCallback(function (initial) {
    var opts = optionsRef.current;
    var mode = opts.mode;
    var editor = editorRef.current;
    if (waitingUpdateRef.current && mode === 'rules') {
      editor.setOption('mode', '');
      modeRef.current = '';
    }
    setMode(mode);
    waitingUpdateRef.current = false;
    var value = opts.value;
    var history = editor.getHistory();
    var INIT_LENGTH = 1024 * 16;
    if (initial && value && value.length > INIT_LENGTH) {
      var elem = message.info('Loading...');
      timerRef.current = setTimeout(function () {
        elem.hide();
        timerRef.current = null;
        setValue(opts.value);
        setHistory(initial, history);
      }, 500);
    } else if (!timerRef.current) {
      setValue(value);
      setHistory(initial, history);
    }
    setTheme(opts.theme);
    setFontSize(opts.fontSize);
    showLineNumber(opts.lineNumbers || false);
    showLineWrapping(opts.lineWrapping || false);
    setReadOnly(opts.readOnly || false);
    setAutoComplete();
    setFoldGutter(opts.foldGutter);
  }, []);

  // ---- Mount effect: create CodeMirror, bind events ----

  React.useEffect(function () {
    var opts = optionsRef.current;
    var container = opts.containerRef && opts.containerRef.current;
    if (!container) {
      return;
    }

    var editor = CodeMirror(container);
    editorRef.current = editor;

    var evts = opts.events;
    var timeout;
    var pluginTimer;

    // Search integration
    var preKeyword;
    var preCursor;

    function find(keyword, prev, start) {
      var $elem = $(container);
      if (!$elem.is(':visible')) {
        return;
      }
      var cursor = start ? null : editor.getCursor();
      var value = editor.getValue();
      if (keyword !== preKeyword) {
        if (cursor && preCursor && preKeyword &&
            cursor.ch === preCursor.ch && cursor.line === preCursor.line) {
          cursor.ch = Math.max(cursor.ch + (prev ? preKeyword.length : -preKeyword.length), 0);
        }
        preKeyword = keyword;
      } else if (prev) {
        if (cursor) {
          cursor.ch = Math.max(cursor.ch - preKeyword.length, 0);
        } else {
          var len = value.length;
          cursor = { line: len, ch: len };
        }
      }
      if (keyword) {
        evts.editorMatchedCount = value.toLowerCase().split(keyword.toLowerCase()).length - 1;
      } else {
        evts.editorMatchedCount = 0;
      }
      cursor = editor.getSearchCursor(keyword, cursor, SEARCH_OPTIONS);
      preCursor = null;
      var result = prev ? cursor.findPrevious() : cursor.findNext();
      if (result) {
        editor.setSelection(cursor.from(), cursor.to());
        editor.scrollIntoView({ from: cursor.from(), to: cursor.to() }, 20);
      } else if (!start) {
        find(keyword, prev, true);
      } else {
        preCursor = editor.getCursor();
        if (preCursor) {
          editor.setSelection(preCursor, preCursor);
        }
      }
      preCursor = preCursor || editor.getCursor();
    }

    function findEditor(e, keyword) {
      find(keyword, e.type === 'findEditorPrev');
    }

    if (evts) {
      evts.on('findEditorNext', findEditor);
      evts.on('findEditorPrev', findEditor);

      evts.on('updatePlugins', function () {
        var curOpts = optionsRef.current;
        var isRulesMode = curOpts.isRulesMode ? curOpts.isRulesMode() : (curOpts.mode === 'rules');
        if (isRulesMode) {
          pluginTimer && clearTimeout(pluginTimer);
          if (curOpts.hide) {
            pluginTimer = null;
            waitingUpdateRef.current = true;
          } else {
            pluginTimer = setTimeout(function () {
              pluginTimer = null;
              var latestOpts = optionsRef.current;
              var isRules = latestOpts.isRulesMode ? latestOpts.isRulesMode() : (latestOpts.mode === 'rules');
              if (isRules) {
                if (latestOpts.hide) {
                  waitingUpdateRef.current = true;
                } else {
                  waitingUpdateRef.current = false;
                  editor.setOption('mode', '');
                  editor.setOption('mode', 'rules');
                }
              }
            }, 600);
          }
        }
      });
    }

    // Change handler
    editor.on('change', function (e) {
      var curOpts = optionsRef.current;
      if (typeof curOpts.onChange === 'function' && editor.getValue() !== (curOpts.value || '')) {
        curOpts.onChange(e);
      }
    });

    // Init
    _init(true);
    $(container).find('.CodeMirror').addClass('fill');

    // Resize handling
    function resize() {
      timeout = null;
      var height = container.offsetHeight || 0;
      var width = container.offsetWidth || 0;
      if (height < 10 || width < 10) {
        timeout = setTimeout(resize, 300);
      } else {
        editor.setSize(width, height);
      }
    }
    function resetThrottle() {
      timeout = timeout || setTimeout(resize, 30);
    }
    setTimeout(resize, 10);
    $(window).on('resize', resetThrottle);
    if (evts) {
      evts.on('editorResize', resetThrottle);
    }

    return function () {
      // Cleanup
      timeout && clearTimeout(timeout);
      pluginTimer && clearTimeout(pluginTimer);
      $(window).off('resize', resetThrottle);
      if (evts) {
        evts.off('findEditorNext', findEditor);
        evts.off('findEditorPrev', findEditor);
        evts.off('editorResize', resetThrottle);
      }
      editor.off('keyup', handleKeyUp);
    };
  }, []); // run once on mount

  return {
    editorRef: editorRef,
    getValue: getValue,
    setValue: setValue,
    setMode: setMode,
    setTheme: setTheme,
    setFontSize: setFontSize,
    showLineNumber: showLineNumber,
    showLineWrapping: showLineWrapping,
    setReadOnly: setReadOnly,
    setAutoComplete: setAutoComplete,
    setFoldGutter: setFoldGutter,
    setHistory: setHistory,
    _init: _init
  };
}

module.exports = useCodeMirror;
