var path = require('path');

module.exports = {
  mode: 'production',
  entry: {
    index: path.join(__dirname, './js/index'),
    decode: path.join(__dirname, './js/decode')
  },
  output: {
    path: path.join(__dirname, '../js'),
    filename: '[name].js'
  },
  resolve: {
    mainFields: ['main']
  },
  module: {
    rules: [
      {
        test: /\.js$/,
        exclude: /node_modules/,
        use: 'swc-loader'
      },
      {
        test: /\.css$/,
        use: ['style-loader', 'css-loader']
      },
      {
        test: /\.(png|woff|woff2|eot|ttf|svg)$/,
        type: 'asset/resource'
      },
      {
        test: /\.scss$/,
        use: [
          'style-loader',
          'css-loader',
          {
            loader: 'sass-loader',
            options: {
              sassOptions: {
                quietDeps: true,
                silenceDeprecations: ['import']
              }
            }
          }
        ]
      },
      {
        test: /\.(png|woff|woff2|eot|ttf|svg)$/,
        type: 'asset/inline'
      }
    ]
  }
};
