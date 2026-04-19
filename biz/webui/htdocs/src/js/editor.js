require('codemirror/lib/codemirror.css');
require('codemirror/theme/neat.css');
require('codemirror/theme/elegant.css');
require('codemirror/theme/erlang-dark.css');
require('codemirror/theme/night.css');
require('codemirror/theme/monokai.css');
require('codemirror/theme/cobalt.css');
require('codemirror/theme/eclipse.css');
require('codemirror/theme/rubyblue.css');
require('codemirror/theme/lesser-dark.css');
require('codemirror/theme/xq-dark.css');
require('codemirror/theme/xq-light.css');
require('codemirror/theme/ambiance.css');
require('codemirror/theme/blackboard.css');
require('codemirror/theme/vibrant-ink.css');
require('codemirror/theme/solarized.css');
require('codemirror/theme/twilight.css');
require('codemirror/theme/midnight.css');
require('codemirror/addon/dialog/dialog.css');
require('codemirror/addon/search/matchesonscrollbar.css');
require('codemirror/addon/fold/foldgutter.css');

require('../css/editor.css');

var $ = require('jquery');
var React = require('react');

require('codemirror/mode/javascript/javascript');
require('codemirror/mode/css/css');
require('codemirror/mode/xml/xml');
require('codemirror/mode/htmlmixed/htmlmixed');
require('codemirror/mode/markdown/markdown');
require('codemirror/addon/dialog/dialog');
require('codemirror/addon/search/searchcursor');
require('codemirror/addon/search/search');
require('codemirror/addon/scroll/annotatescrollbar');
require('codemirror/addon/search/matchesonscrollbar');

require('codemirror/addon/fold/foldcode');
require('codemirror/addon/fold/foldgutter');
require('codemirror/addon/fold/brace-fold');
require('codemirror/addon/fold/comment-fold');

var rulesHint = require('./rules-hint');
var events = require('./events');
var useCodeMirror = require('./hooks/use-codemirror');

require('./rules-mode');
var RULES_COMMENT_RE = /^(\s*)#\s*/;
var JS_COMMENT_RE = /^(\s*)\/\/+\s?/;
var NO_SPACE_RE = /\S/;

var Editor = React.forwardRef(function Editor(props, ref) {
  var containerRef = React.useRef(null);
  var propsRef = React.useRef(props);
  propsRef.current = props;

  var isRulesMode = React.useCallback(function () {
    return props.mode === 'rules' || cm.editorRef.current &&
      cm.editorRef.current.getOption && cm.editorRef.current.getOption('mode') === 'rules';
  }, [props.mode]);

  var cm = useCodeMirror({
    containerRef: containerRef,
    onChange: props.onChange,
    onFormat: props.onFormat,
    onInspect: props.onInspect,
    mode: props.mode,
    value: props.value,
    theme: props.theme,
    fontSize: props.fontSize,
    readOnly: props.readOnly,
    lineNumbers: props.lineNumbers,
    lineWrapping: props.lineWrapping,
    foldGutter: props.foldGutter,
    modal: props.modal,
    hide: props.hide,
    isRulesMode: isRulesMode,
    rulesHint: rulesHint,
    events: events
  });

  // Expose _editor for rules-dialog.js (legacy ref access)
  React.useImperativeHandle(ref, function () {
    return {
      _editor: cm.editorRef.current
    };
  });

  // Re-init on prop changes (replaces componentDidUpdate)
  var mountedRef = React.useRef(false);
  React.useEffect(function () {
    if (mountedRef.current) {
      cm._init();
    } else {
      mountedRef.current = true;
    }
  });

  // mousedown: ctrl/cmd-click link prevention
  React.useEffect(function () {
    var editor = cm.editorRef.current;
    if (!editor) {
      return;
    }
    function handleMouseDown(_, e) {
      if (!(e.ctrlKey || e.metaKey)) {
        return;
      }
      var target = $(e.target);
      if (
        target.hasClass('cm-js-type') ||
        target.hasClass('cm-js-at') ||
        target.hasClass('cm-js-http-url')
      ) {
        e.preventDefault();
      }
    }
    editor.on('mousedown', handleMouseDown);
    return function () {
      editor.off('mousedown', handleMouseDown);
    };
  }, []);

  // dblclick on line numbers to toggle comment
  React.useEffect(function () {
    var elem = containerRef.current;
    var editor = cm.editorRef.current;
    if (!elem || !editor) {
      return;
    }
    var getCh = function (ch, dis) {
      return Math.max(0, ch + dis);
    };
    var $elem = $(elem);
    function handleDblClick(e) {
      var num = parseInt($(e.target).text(), 10);
      if (!(num > 0)) {
        return;
      }
      var lineNum = num - 1;
      var line = editor.getLine(lineNum);
      if (!line || !line.trim()) {
        return;
      }
      var isRules = propsRef.current.mode === 'rules' || editor.getOption('mode') === 'rules';
      var commentRE = isRules ? RULES_COMMENT_RE : JS_COMMENT_RE;
      var origLine = line;
      if (commentRE.test(line)) {
        line = line.replace(commentRE, '$1');
      } else {
        line = (isRules ? '#' : '//') + (/^\s/.test(line) ? '' : ' ') + line;
      }
      var list = editor.listSelections();
      var resetRange;
      var len = list && list.length;
      var dis = line.length - origLine.length;
      if (list && list.length) {
        for (var i = 0; i < len; i++) {
          var pre = list[i];
          var hLine = pre.head.line;
          var aLine = pre.anchor.line;
          if (hLine === lineNum) {
            resetRange = true;
            pre.head.ch = getCh(pre.head.ch, dis);
            if (aLine === hLine && pre.head !== pre.anchor) {
              pre.anchor.ch = getCh(pre.anchor.ch, dis);
            }
            break;
          }
          if (aLine === lineNum) {
            resetRange = true;
            pre.anchor.ch = getCh(pre.anchor.ch, dis);
            break;
          }
        }
      }
      editor.replaceRange(
        line + '\n',
        { line: lineNum, ch: 0 },
        { line: num, ch: 0 }
      );
      if (resetRange) {
        editor.setSelections(list);
      }
      events.trigger('toggleCommentInEditor');
    }
    $elem.on('dblclick', '.CodeMirror-linenumber', handleDblClick);
    return function () {
      $elem.off('dblclick', '.CodeMirror-linenumber', handleDblClick);
    };
  }, []);

  // keydown: help key, format/inspect, comment toggling
  React.useEffect(function () {
    var elem = containerRef.current;
    var editor = cm.editorRef.current;
    if (!elem || !editor) {
      return;
    }
    var $elem = $(elem);
    function handleKeyDown(e) {
      var curProps = propsRef.current;
      var isRules = curProps.mode === 'rules' || editor.getOption('mode') === 'rules';
      var isJS = editor.getOption('mode') === 'javascript';
      if (isRules) {
        var options = {
          name: curProps.mode,
          url: location.href
        };
        if (!e.ctrlKey && !e.metaKey && e.keyCode === 112) {
          var helpUrl = rulesHint.getHelpUrl(editor, options);
          if (!helpUrl) {
            return;
          }
          window.open(helpUrl);
          e.stopPropagation();
          e.preventDefault();
          return true;
        }
        try {
          var onKeyDown = window.parent.onWhistleRulesEditorKeyDown;
          if (
            typeof onKeyDown === 'function' &&
            onKeyDown(e, options) === false
          ) {
            e.stopPropagation();
            e.preventDefault();
            return true;
          }
        } catch (e) {}
      }
      if (e.shiftKey && (e.metaKey || e.ctrlKey)) {
        var onFormat = curProps.onFormat;
        var onInspect = curProps.onInspect;
        if (typeof onFormat === 'function' && e.keyCode === 70) {
          onFormat(e);
        } else if (typeof onInspect === 'function' && e.keyCode === 73) {
          onInspect(e);
        }
      }
      if (
        (!isRules && !isJS) ||
        !(e.ctrlKey || e.metaKey) ||
        e.keyCode != 191
      ) {
        return;
      }

      var list = editor.listSelections();
      if (!list || !list.length) {
        return;
      }
      var commentRE = isRules ? RULES_COMMENT_RE : JS_COMMENT_RE;
      var isShiftKey = e.shiftKey;
      var isEmpty;
      var ranges = [];
      list.forEach(function (range) {
        var anchor = range.anchor;
        var head = range.head;
        var lines = [];
        var hasComment, hasRule, revert;

        if (anchor.line > head.line) {
          revert = anchor;
          anchor = head;
          head = revert;
        }

        for (var i = anchor.line; i <= head.line; i++) {
          var line = editor.getLine(i);
          if (commentRE.test(line)) {
            hasComment = true;
          } else if (NO_SPACE_RE.test(line)) {
            hasRule = true;
          }
          lines.push(line);
        }

        if ((isEmpty = !hasComment && !hasRule)) {
          return;
        }
        var lastIndex, firstLine, lastLine;
        if (hasRule) {
          lastIndex = lines.length - 1;
          firstLine = lines[0];
          lastLine = lines[lastIndex];
          lines = lines.map(function (line) {
            if (!NO_SPACE_RE.test(line)) {
              return line;
            }
            if (isShiftKey && commentRE.test(line)) {
              return line.replace(commentRE, '$1');
            }
            return (isRules ? '# ' : '// ') + line;
          });
        } else {
          firstLine = lines[0];
          lastIndex = lines.length - 1;
          lastLine = lines[lastIndex];
          lines = lines.map(function (line) {
            return line.replace(commentRE, '$1');
          });
        }
        if (anchor.ch != 0) {
          anchor.ch += lines[0].length - firstLine.length;
          if (anchor.ch < 0) {
            anchor.ch = 0;
          }
        }
        if (head.ch != 0 && head != anchor) {
          head.ch += lines[lastIndex].length - lastLine.length;
          if (head.ch < 0) {
            head.ch = 0;
          }
        }
        if (revert) {
          editor.replaceRange(
            lines.join('\n') + '\n',
            { line: head.line + 1, ch: 0 },
            { line: anchor.line, ch: 0 }
          );
          ranges.push({ anchor: head, head: anchor });
        } else {
          editor.replaceRange(
            lines.join('\n') + '\n',
            { line: anchor.line, ch: 0 },
            { line: head.line + 1, ch: 0 }
          );
          ranges.push({ anchor: anchor, head: head });
        }
      });
      if (!isEmpty) {
        editor.setSelections(ranges);
      }
    }
    $elem.on('keydown', handleKeyDown);
    return function () {
      $elem.off('keydown', handleKeyDown);
    };
  }, []);

  return (
    <div
      tabIndex="0"
      ref={containerRef}
      className="fill v-box w-list-content w-fix-drag"
    />
  );
});

module.exports = Editor;
