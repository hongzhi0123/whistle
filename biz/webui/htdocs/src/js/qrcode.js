var React = require('react');
var QRCode = require('qrcode');

function getSize(size) {
  return size > 0 ? size : 320;
}

function getDataURL(options, cb) {
  QRCode.toDataURL(
    options.url,
    {
      width: getSize(options.width),
      height: getSize(options.height),
      margin: 0
    },
    function (err, dataURL) {
      cb(err, dataURL);
    }
  );
}

function QRCodeImg(props) {
  var dataRef = React.useRef({});
  var [, forceState] = React.useState(0);

  React.useEffect(() => {
    var data = dataRef.current;
    if (!props.url) {
      data.dataURL = null;
      data.error = null;
      return;
    }
    if (props.url == data.url) {
      return;
    }
    getDataURL(props, function (err, dataURL) {
      data.url = props.url;
      data.error = err;
      data.dataURL = dataURL;
      forceState((s) => s + 1);
    });
  }, [props.url]);

  const renderError = () => {
    var error = dataRef.current.error;
    if (!error) {
      return props.url ? 'Generating...' : null;
    }
    return (
      <div className="w-qrcode-error">
        {error.message || 'Error occurred'}
      </div>
    );
  };

  var data = dataRef.current;
  var dataURL = data.dataURL;
  var size = { width: getSize(props.width), height: getSize(props.width) };

  return (
    <div className="w-qrcode-wrap" style={size}>
      {dataURL ? <img src={dataURL} /> : renderError()}
    </div>
  );
}

module.exports = QRCodeImg;
