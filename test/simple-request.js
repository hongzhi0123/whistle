var http = require('http');
var https = require('https');
var parseUrl = require('url').parse;

function makeRequest(options, callback) {
  if (typeof options === 'string') {
    options = { url: options };
  }
  var urlOpts = parseUrl(options.url || options.uri);
  var isHttps = urlOpts.protocol === 'https:';
  var reqModule = isHttps ? https : http;
  var reqOpts = {
    method: options.method || 'GET',
    hostname: urlOpts.hostname,
    port: urlOpts.port || (isHttps ? 443 : 80),
    path: urlOpts.path,
    headers: Object.assign({}, options.headers || {}, { host: urlOpts.host }),
    rejectUnauthorized: options.rejectUnauthorized !== false ? true : false,
    agent: options.agent || undefined
  };

  if (options._proxyHost) {
    reqOpts.hostname = options._proxyHost;
    reqOpts.port = options._proxyPort;
    reqOpts.path = options.url || options.uri;
  }

  var req = reqModule.request(reqOpts, function(res) {
    var chunks = [];
    res.on('data', function(chunk) { chunks.push(chunk); });
    res.on('end', function() {
      var body = Buffer.concat(chunks).toString();
      res.body = body;
      callback(null, res, body);
    });
  });
  req.on('error', function(err) {
    callback(err);
  });
  if (options.body) {
    req.write(options.body);
  }
  req.end();
}

function defaults(defaultOpts) {
  return function(options, callback) {
    if (typeof options === 'string') {
      options = { url: options, rejectUnauthorized: false };
    }
    if (defaultOpts.proxy) {
      var proxyUrl = parseUrl(defaultOpts.proxy);
      options._proxyHost = proxyUrl.hostname;
      options._proxyPort = proxyUrl.port;
    }
    return makeRequest(options, callback);
  };
}

makeRequest.defaults = defaults;
module.exports = makeRequest;
