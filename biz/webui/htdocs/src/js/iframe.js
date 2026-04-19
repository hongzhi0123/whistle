require('../css/iframe.css');
var React = require('react');
var dataCenter = require('./data-center');

function IFrame(props) {
  const iframeRef = React.useRef(null);

  const getWindow = () => {
    return iframeRef.current.contentWindow;
  };

  const onload = (e) => {
    var onLoad = props.onLoad;
    if (typeof onLoad === 'function') {
      onLoad(e);
    }
    dataCenter.handleIframeLoad(e);
  };

  var className = props.className;
  return (
    <div className={'fill box w-fix-drag w-iframe' + (className ? ' ' + className : '')} style={props.style}>
      <iframe ref={iframeRef} onLoad={onload} src={props.src} className="fill" />
    </div>
  );
}

module.exports = IFrame;
