require('../css/divider.css');
var $ = require('jquery');
var React = require('react');
var { useState, useEffect, useRef } = require('react');
var ReactDOM = require('react-dom');

var util = require('./util');

var HIDE = { display: 'none' };

util.addDragEvent('.w-divider', function (target, x, y) {
  target = target.parent();
  var con = target.parent();
  var isVertical = !con.hasClass('box');
  var isRight = target.hasClass('w-divider-right');
  var size = isVertical
    ? target[0].offsetHeight - (isRight ? y : -y)
    : target[0].offsetWidth - (isRight ? x : -x);
  var conSize = con[0][isVertical ? 'offsetHeight' : 'offsetWidth'];
  target[isVertical ? 'height' : 'width'](
    Math.min(conSize - 5, Math.max(5, size))
  );
});

var Divider = (props) => {
  var [leftWidthState, setLeftWidthState] = useState(0);
  var dividerRef = useRef(null);
  var [inited, setInited] = useState(false);
  var [needReset, setNeedReset] = useState(false);

  var triggerDOMReady = () => {
    if (inited) {
      return;
    }
    setInited(true);
    props.onDOMReady && props.onDOMReady();
  };

  var reset = () => {
    var divider = dividerRef.current;
    if (!divider || !divider.offsetHeight) {
      setNeedReset(true);
      return;
    }
    setNeedReset(false);
    var vertical = util.getBool(props.vertical);
    var prop = vertical ? 'height' : 'width';
    var con = $(divider);
    var leftElem = con.children('.w-divider-left');
    var rightElem = con.children('.w-divider-right');
    leftElem.add(rightElem).css({ height: 'auto', width: 'auto' });

    if (leftWidthState > 0) {
      leftElem[prop](leftWidthState);
      triggerDOMReady();
      return;
    }

    var rightWidth = parseInt(props.rightWidth, 10);
    if (!(rightWidth > 0)) {
      setTimeout(function () {
        var ratio = props.splitRatio;
        rightWidth =
          (vertical ? divider.offsetHeight : divider.offsetWidth) * (ratio > 0 ? ratio : 1 / 2);
        rightElem[prop](Math.max(rightWidth, 5));
        triggerDOMReady();
      }, 10);
      return;
    }

    rightElem[prop](Math.max(rightWidth, 5));
    triggerDOMReady();
  };

  useEffect(() => {
    reset();
  }, []);

  useEffect(() => {
    if (needReset) {
      reset();
    }
  }, [needReset]);

  useEffect(() => {
    var leftWidth = parseInt(props.leftWidth, 10);
    if (leftWidth > 0) {
      setLeftWidthState(leftWidth);
    }
  }, [props.leftWidth]);

  var vertical = util.getBool(props.vertical);
  var divider = <div className="w-divider" onDoubleClick={reset} />;
  var hideLeft = props.hideLeft;
  var hideRight = props.hideRight;
  var leftWidth = parseInt(props.leftWidth, 10);
  var noLeft = (leftWidthState > 0 || leftWidth > 0) || hideLeft;

  return (
    <div
      ref={dividerRef}
      className={
        (vertical ? 'v-box' : 'box') +
        ' fill w-divider-con ' +
        (props.className || '') +
        (util.getBool(props.hide) ? ' hide' : '')
      }
    >
      <div
        style={hideLeft ? HIDE : undefined}
        className={
          (leftWidthState || leftWidth ? '' : 'fill ') +
          'w-divider-left v-box ' +
          (props.leftClassName || '')
        }
      >
        {leftWidthState || leftWidth ? null : divider}
        {props.children[0]}
      </div>
      <div
        style={hideRight ? HIDE : undefined}
        className={
          (noLeft ? 'fill ' : '') +
          'w-divider-right v-box ' +
          (props.rightClassName || '')
        }
      >
        {noLeft ? null : divider}
        {props.children[1]}
      </div>
    </div>
  );
};

module.exports = Divider;