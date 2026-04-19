var React = require('react');
var events = require('./events');
var EnableHttpsBtn = require('./enable-https-btn');
var util = require('./util');


function Tips(props) {
  const showFrames = () => {
    var data = props.data || {};
    events.trigger('showFrames' + (data.inComposer ? 'InComposer' : ''));
  };

  var data = props.data || { hide: true };
  var className = 'w-textview-tips' + (data.hide ? ' hide' : '');
  if (data.isFrames) {
    return (
      <a className={className} onClick={showFrames}>
        View Frames
      </a>
    );
  }
  if (data.isHttps) {
    return (
      <div className={className}>
        <p>
          {data.importedData ? null : <EnableHttpsBtn />}
          Tunnel
        </p>
        <a
          href={util.getDocUrl('gui/https.html')}
          target="_blank" rel="noreferrer"
        >
          Click here for more information
        </a>
      </div>
    );
  }
  return (
    <div className={className}>
      <p>{data.message}</p>
      {data.url ? (
        <a href={data.url} target="_blank" rel="noreferrer">
          Open the URL in new window
        </a>
      ) : undefined}
    </div>
  );
}

module.exports = Tips;
