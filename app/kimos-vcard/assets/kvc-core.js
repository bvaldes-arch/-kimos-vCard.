/*
 * KIMOS vCard — núcleo de la tarjeta (compartido).
 *
 * Este mismo código pinta la tarjeta en TRES lugares, para que lo que ve quien
 * escanea sea exactamente lo que se edita:
 *   1. La vista previa dentro de la app de KIMOS (dist/index.js).
 *   2. La página pública que abre el QR (assets/card.html), servida por KIMOS.
 *   3. La página autónoma exportable (docs/index.html), para alojar donde sea.
 *
 * Sin dependencias de red: íconos SVG y motor QR (qrcode-generator, MIT,
 * Kazuhiko Arase) van embebidos. Todo texto del perfil se pinta como texto
 * (textContent), nunca como HTML.
 */
var KVC = (function () {
  'use strict';

  /* ── Motor QR (qrcode-generator 1.4.4, MIT) ─────────────────────────── */
  var qrcode = (function () {
    //---------------------------------------------------------------------
//
// QR Code Generator for JavaScript
//
// Copyright (c) 2009 Kazuhiko Arase
//
// URL: http://www.d-project.com/
//
// Licensed under the MIT license:
//  http://www.opensource.org/licenses/mit-license.php
//
// The word 'QR Code' is registered trademark of
// DENSO WAVE INCORPORATED
//  http://www.denso-wave.com/qrcode/faqpatent-e.html
//
//---------------------------------------------------------------------

var qrcode = function() {

  //---------------------------------------------------------------------
  // qrcode
  //---------------------------------------------------------------------

  /**
   * qrcode
   * @param typeNumber 1 to 40
   * @param errorCorrectionLevel 'L','M','Q','H'
   */
  var qrcode = function(typeNumber, errorCorrectionLevel) {

    var PAD0 = 0xEC;
    var PAD1 = 0x11;

    var _typeNumber = typeNumber;
    var _errorCorrectionLevel = QRErrorCorrectionLevel[errorCorrectionLevel];
    var _modules = null;
    var _moduleCount = 0;
    var _dataCache = null;
    var _dataList = [];

    var _this = {};

    var makeImpl = function(test, maskPattern) {

      _moduleCount = _typeNumber * 4 + 17;
      _modules = function(moduleCount) {
        var modules = new Array(moduleCount);
        for (var row = 0; row < moduleCount; row += 1) {
          modules[row] = new Array(moduleCount);
          for (var col = 0; col < moduleCount; col += 1) {
            modules[row][col] = null;
          }
        }
        return modules;
      }(_moduleCount);

      setupPositionProbePattern(0, 0);
      setupPositionProbePattern(_moduleCount - 7, 0);
      setupPositionProbePattern(0, _moduleCount - 7);
      setupPositionAdjustPattern();
      setupTimingPattern();
      setupTypeInfo(test, maskPattern);

      if (_typeNumber >= 7) {
        setupTypeNumber(test);
      }

      if (_dataCache == null) {
        _dataCache = createData(_typeNumber, _errorCorrectionLevel, _dataList);
      }

      mapData(_dataCache, maskPattern);
    };

    var setupPositionProbePattern = function(row, col) {

      for (var r = -1; r <= 7; r += 1) {

        if (row + r <= -1 || _moduleCount <= row + r) continue;

        for (var c = -1; c <= 7; c += 1) {

          if (col + c <= -1 || _moduleCount <= col + c) continue;

          if ( (0 <= r && r <= 6 && (c == 0 || c == 6) )
              || (0 <= c && c <= 6 && (r == 0 || r == 6) )
              || (2 <= r && r <= 4 && 2 <= c && c <= 4) ) {
            _modules[row + r][col + c] = true;
          } else {
            _modules[row + r][col + c] = false;
          }
        }
      }
    };

    var getBestMaskPattern = function() {

      var minLostPoint = 0;
      var pattern = 0;

      for (var i = 0; i < 8; i += 1) {

        makeImpl(true, i);

        var lostPoint = QRUtil.getLostPoint(_this);

        if (i == 0 || minLostPoint > lostPoint) {
          minLostPoint = lostPoint;
          pattern = i;
        }
      }

      return pattern;
    };

    var setupTimingPattern = function() {

      for (var r = 8; r < _moduleCount - 8; r += 1) {
        if (_modules[r][6] != null) {
          continue;
        }
        _modules[r][6] = (r % 2 == 0);
      }

      for (var c = 8; c < _moduleCount - 8; c += 1) {
        if (_modules[6][c] != null) {
          continue;
        }
        _modules[6][c] = (c % 2 == 0);
      }
    };

    var setupPositionAdjustPattern = function() {

      var pos = QRUtil.getPatternPosition(_typeNumber);

      for (var i = 0; i < pos.length; i += 1) {

        for (var j = 0; j < pos.length; j += 1) {

          var row = pos[i];
          var col = pos[j];

          if (_modules[row][col] != null) {
            continue;
          }

          for (var r = -2; r <= 2; r += 1) {

            for (var c = -2; c <= 2; c += 1) {

              if (r == -2 || r == 2 || c == -2 || c == 2
                  || (r == 0 && c == 0) ) {
                _modules[row + r][col + c] = true;
              } else {
                _modules[row + r][col + c] = false;
              }
            }
          }
        }
      }
    };

    var setupTypeNumber = function(test) {

      var bits = QRUtil.getBCHTypeNumber(_typeNumber);

      for (var i = 0; i < 18; i += 1) {
        var mod = (!test && ( (bits >> i) & 1) == 1);
        _modules[Math.floor(i / 3)][i % 3 + _moduleCount - 8 - 3] = mod;
      }

      for (var i = 0; i < 18; i += 1) {
        var mod = (!test && ( (bits >> i) & 1) == 1);
        _modules[i % 3 + _moduleCount - 8 - 3][Math.floor(i / 3)] = mod;
      }
    };

    var setupTypeInfo = function(test, maskPattern) {

      var data = (_errorCorrectionLevel << 3) | maskPattern;
      var bits = QRUtil.getBCHTypeInfo(data);

      // vertical
      for (var i = 0; i < 15; i += 1) {

        var mod = (!test && ( (bits >> i) & 1) == 1);

        if (i < 6) {
          _modules[i][8] = mod;
        } else if (i < 8) {
          _modules[i + 1][8] = mod;
        } else {
          _modules[_moduleCount - 15 + i][8] = mod;
        }
      }

      // horizontal
      for (var i = 0; i < 15; i += 1) {

        var mod = (!test && ( (bits >> i) & 1) == 1);

        if (i < 8) {
          _modules[8][_moduleCount - i - 1] = mod;
        } else if (i < 9) {
          _modules[8][15 - i - 1 + 1] = mod;
        } else {
          _modules[8][15 - i - 1] = mod;
        }
      }

      // fixed module
      _modules[_moduleCount - 8][8] = (!test);
    };

    var mapData = function(data, maskPattern) {

      var inc = -1;
      var row = _moduleCount - 1;
      var bitIndex = 7;
      var byteIndex = 0;
      var maskFunc = QRUtil.getMaskFunction(maskPattern);

      for (var col = _moduleCount - 1; col > 0; col -= 2) {

        if (col == 6) col -= 1;

        while (true) {

          for (var c = 0; c < 2; c += 1) {

            if (_modules[row][col - c] == null) {

              var dark = false;

              if (byteIndex < data.length) {
                dark = ( ( (data[byteIndex] >>> bitIndex) & 1) == 1);
              }

              var mask = maskFunc(row, col - c);

              if (mask) {
                dark = !dark;
              }

              _modules[row][col - c] = dark;
              bitIndex -= 1;

              if (bitIndex == -1) {
                byteIndex += 1;
                bitIndex = 7;
              }
            }
          }

          row += inc;

          if (row < 0 || _moduleCount <= row) {
            row -= inc;
            inc = -inc;
            break;
          }
        }
      }
    };

    var createBytes = function(buffer, rsBlocks) {

      var offset = 0;

      var maxDcCount = 0;
      var maxEcCount = 0;

      var dcdata = new Array(rsBlocks.length);
      var ecdata = new Array(rsBlocks.length);

      for (var r = 0; r < rsBlocks.length; r += 1) {

        var dcCount = rsBlocks[r].dataCount;
        var ecCount = rsBlocks[r].totalCount - dcCount;

        maxDcCount = Math.max(maxDcCount, dcCount);
        maxEcCount = Math.max(maxEcCount, ecCount);

        dcdata[r] = new Array(dcCount);

        for (var i = 0; i < dcdata[r].length; i += 1) {
          dcdata[r][i] = 0xff & buffer.getBuffer()[i + offset];
        }
        offset += dcCount;

        var rsPoly = QRUtil.getErrorCorrectPolynomial(ecCount);
        var rawPoly = qrPolynomial(dcdata[r], rsPoly.getLength() - 1);

        var modPoly = rawPoly.mod(rsPoly);
        ecdata[r] = new Array(rsPoly.getLength() - 1);
        for (var i = 0; i < ecdata[r].length; i += 1) {
          var modIndex = i + modPoly.getLength() - ecdata[r].length;
          ecdata[r][i] = (modIndex >= 0)? modPoly.getAt(modIndex) : 0;
        }
      }

      var totalCodeCount = 0;
      for (var i = 0; i < rsBlocks.length; i += 1) {
        totalCodeCount += rsBlocks[i].totalCount;
      }

      var data = new Array(totalCodeCount);
      var index = 0;

      for (var i = 0; i < maxDcCount; i += 1) {
        for (var r = 0; r < rsBlocks.length; r += 1) {
          if (i < dcdata[r].length) {
            data[index] = dcdata[r][i];
            index += 1;
          }
        }
      }

      for (var i = 0; i < maxEcCount; i += 1) {
        for (var r = 0; r < rsBlocks.length; r += 1) {
          if (i < ecdata[r].length) {
            data[index] = ecdata[r][i];
            index += 1;
          }
        }
      }

      return data;
    };

    var createData = function(typeNumber, errorCorrectionLevel, dataList) {

      var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, errorCorrectionLevel);

      var buffer = qrBitBuffer();

      for (var i = 0; i < dataList.length; i += 1) {
        var data = dataList[i];
        buffer.put(data.getMode(), 4);
        buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber) );
        data.write(buffer);
      }

      // calc num max data.
      var totalDataCount = 0;
      for (var i = 0; i < rsBlocks.length; i += 1) {
        totalDataCount += rsBlocks[i].dataCount;
      }

      if (buffer.getLengthInBits() > totalDataCount * 8) {
        throw 'code length overflow. ('
          + buffer.getLengthInBits()
          + '>'
          + totalDataCount * 8
          + ')';
      }

      // end code
      if (buffer.getLengthInBits() + 4 <= totalDataCount * 8) {
        buffer.put(0, 4);
      }

      // padding
      while (buffer.getLengthInBits() % 8 != 0) {
        buffer.putBit(false);
      }

      // padding
      while (true) {

        if (buffer.getLengthInBits() >= totalDataCount * 8) {
          break;
        }
        buffer.put(PAD0, 8);

        if (buffer.getLengthInBits() >= totalDataCount * 8) {
          break;
        }
        buffer.put(PAD1, 8);
      }

      return createBytes(buffer, rsBlocks);
    };

    _this.addData = function(data, mode) {

      mode = mode || 'Byte';

      var newData = null;

      switch(mode) {
      case 'Numeric' :
        newData = qrNumber(data);
        break;
      case 'Alphanumeric' :
        newData = qrAlphaNum(data);
        break;
      case 'Byte' :
        newData = qr8BitByte(data);
        break;
      case 'Kanji' :
        newData = qrKanji(data);
        break;
      default :
        throw 'mode:' + mode;
      }

      _dataList.push(newData);
      _dataCache = null;
    };

    _this.isDark = function(row, col) {
      if (row < 0 || _moduleCount <= row || col < 0 || _moduleCount <= col) {
        throw row + ',' + col;
      }
      return _modules[row][col];
    };

    _this.getModuleCount = function() {
      return _moduleCount;
    };

    _this.make = function() {
      if (_typeNumber < 1) {
        var typeNumber = 1;

        for (; typeNumber < 40; typeNumber++) {
          var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, _errorCorrectionLevel);
          var buffer = qrBitBuffer();

          for (var i = 0; i < _dataList.length; i++) {
            var data = _dataList[i];
            buffer.put(data.getMode(), 4);
            buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber) );
            data.write(buffer);
          }

          var totalDataCount = 0;
          for (var i = 0; i < rsBlocks.length; i++) {
            totalDataCount += rsBlocks[i].dataCount;
          }

          if (buffer.getLengthInBits() <= totalDataCount * 8) {
            break;
          }
        }

        _typeNumber = typeNumber;
      }

      makeImpl(false, getBestMaskPattern() );
    };

    _this.createTableTag = function(cellSize, margin) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var qrHtml = '';

      qrHtml += '<table style="';
      qrHtml += ' border-width: 0px; border-style: none;';
      qrHtml += ' border-collapse: collapse;';
      qrHtml += ' padding: 0px; margin: ' + margin + 'px;';
      qrHtml += '">';
      qrHtml += '<tbody>';

      for (var r = 0; r < _this.getModuleCount(); r += 1) {

        qrHtml += '<tr>';

        for (var c = 0; c < _this.getModuleCount(); c += 1) {
          qrHtml += '<td style="';
          qrHtml += ' border-width: 0px; border-style: none;';
          qrHtml += ' border-collapse: collapse;';
          qrHtml += ' padding: 0px; margin: 0px;';
          qrHtml += ' width: ' + cellSize + 'px;';
          qrHtml += ' height: ' + cellSize + 'px;';
          qrHtml += ' background-color: ';
          qrHtml += _this.isDark(r, c)? '#000000' : '#ffffff';
          qrHtml += ';';
          qrHtml += '"/>';
        }

        qrHtml += '</tr>';
      }

      qrHtml += '</tbody>';
      qrHtml += '</table>';

      return qrHtml;
    };

    _this.createSvgTag = function(cellSize, margin, alt, title) {

      var opts = {};
      if (typeof arguments[0] == 'object') {
        // Called by options.
        opts = arguments[0];
        // overwrite cellSize and margin.
        cellSize = opts.cellSize;
        margin = opts.margin;
        alt = opts.alt;
        title = opts.title;
      }

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      // Compose alt property surrogate
      alt = (typeof alt === 'string') ? {text: alt} : alt || {};
      alt.text = alt.text || null;
      alt.id = (alt.text) ? alt.id || 'qrcode-description' : null;

      // Compose title property surrogate
      title = (typeof title === 'string') ? {text: title} : title || {};
      title.text = title.text || null;
      title.id = (title.text) ? title.id || 'qrcode-title' : null;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var c, mc, r, mr, qrSvg='', rect;

      rect = 'l' + cellSize + ',0 0,' + cellSize +
        ' -' + cellSize + ',0 0,-' + cellSize + 'z ';

      qrSvg += '<svg version="1.1" xmlns="http://www.w3.org/2000/svg"';
      qrSvg += !opts.scalable ? ' width="' + size + 'px" height="' + size + 'px"' : '';
      qrSvg += ' viewBox="0 0 ' + size + ' ' + size + '" ';
      qrSvg += ' preserveAspectRatio="xMinYMin meet"';
      qrSvg += (title.text || alt.text) ? ' role="img" aria-labelledby="' +
          escapeXml([title.id, alt.id].join(' ').trim() ) + '"' : '';
      qrSvg += '>';
      qrSvg += (title.text) ? '<title id="' + escapeXml(title.id) + '">' +
          escapeXml(title.text) + '</title>' : '';
      qrSvg += (alt.text) ? '<description id="' + escapeXml(alt.id) + '">' +
          escapeXml(alt.text) + '</description>' : '';
      qrSvg += '<rect width="100%" height="100%" fill="white" cx="0" cy="0"/>';
      qrSvg += '<path d="';

      for (r = 0; r < _this.getModuleCount(); r += 1) {
        mr = r * cellSize + margin;
        for (c = 0; c < _this.getModuleCount(); c += 1) {
          if (_this.isDark(r, c) ) {
            mc = c*cellSize+margin;
            qrSvg += 'M' + mc + ',' + mr + rect;
          }
        }
      }

      qrSvg += '" stroke="transparent" fill="black"/>';
      qrSvg += '</svg>';

      return qrSvg;
    };

    _this.createDataURL = function(cellSize, margin) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      return createDataURL(size, size, function(x, y) {
        if (min <= x && x < max && min <= y && y < max) {
          var c = Math.floor( (x - min) / cellSize);
          var r = Math.floor( (y - min) / cellSize);
          return _this.isDark(r, c)? 0 : 1;
        } else {
          return 1;
        }
      } );
    };

    _this.createImgTag = function(cellSize, margin, alt) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;

      var img = '';
      img += '<img';
      img += '\u0020src="';
      img += _this.createDataURL(cellSize, margin);
      img += '"';
      img += '\u0020width="';
      img += size;
      img += '"';
      img += '\u0020height="';
      img += size;
      img += '"';
      if (alt) {
        img += '\u0020alt="';
        img += escapeXml(alt);
        img += '"';
      }
      img += '/>';

      return img;
    };

    var escapeXml = function(s) {
      var escaped = '';
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charAt(i);
        switch(c) {
        case '<': escaped += '&lt;'; break;
        case '>': escaped += '&gt;'; break;
        case '&': escaped += '&amp;'; break;
        case '"': escaped += '&quot;'; break;
        default : escaped += c; break;
        }
      }
      return escaped;
    };

    var _createHalfASCII = function(margin) {
      var cellSize = 1;
      margin = (typeof margin == 'undefined')? cellSize * 2 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      var y, x, r1, r2, p;

      var blocks = {
        '██': '█',
        '█ ': '▀',
        ' █': '▄',
        '  ': ' '
      };

      var blocksLastLineNoMargin = {
        '██': '▀',
        '█ ': '▀',
        ' █': ' ',
        '  ': ' '
      };

      var ascii = '';
      for (y = 0; y < size; y += 2) {
        r1 = Math.floor((y - min) / cellSize);
        r2 = Math.floor((y + 1 - min) / cellSize);
        for (x = 0; x < size; x += 1) {
          p = '█';

          if (min <= x && x < max && min <= y && y < max && _this.isDark(r1, Math.floor((x - min) / cellSize))) {
            p = ' ';
          }

          if (min <= x && x < max && min <= y+1 && y+1 < max && _this.isDark(r2, Math.floor((x - min) / cellSize))) {
            p += ' ';
          }
          else {
            p += '█';
          }

          // Output 2 characters per pixel, to create full square. 1 character per pixels gives only half width of square.
          ascii += (margin < 1 && y+1 >= max) ? blocksLastLineNoMargin[p] : blocks[p];
        }

        ascii += '\n';
      }

      if (size % 2 && margin > 0) {
        return ascii.substring(0, ascii.length - size - 1) + Array(size+1).join('▀');
      }

      return ascii.substring(0, ascii.length-1);
    };

    _this.createASCII = function(cellSize, margin) {
      cellSize = cellSize || 1;

      if (cellSize < 2) {
        return _createHalfASCII(margin);
      }

      cellSize -= 1;
      margin = (typeof margin == 'undefined')? cellSize * 2 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      var y, x, r, p;

      var white = Array(cellSize+1).join('██');
      var black = Array(cellSize+1).join('  ');

      var ascii = '';
      var line = '';
      for (y = 0; y < size; y += 1) {
        r = Math.floor( (y - min) / cellSize);
        line = '';
        for (x = 0; x < size; x += 1) {
          p = 1;

          if (min <= x && x < max && min <= y && y < max && _this.isDark(r, Math.floor((x - min) / cellSize))) {
            p = 0;
          }

          // Output 2 characters per pixel, to create full square. 1 character per pixels gives only half width of square.
          line += p ? white : black;
        }

        for (r = 0; r < cellSize; r += 1) {
          ascii += line + '\n';
        }
      }

      return ascii.substring(0, ascii.length-1);
    };

    _this.renderTo2dContext = function(context, cellSize) {
      cellSize = cellSize || 2;
      var length = _this.getModuleCount();
      for (var row = 0; row < length; row++) {
        for (var col = 0; col < length; col++) {
          context.fillStyle = _this.isDark(row, col) ? 'black' : 'white';
          context.fillRect(row * cellSize, col * cellSize, cellSize, cellSize);
        }
      }
    }

    return _this;
  };

  //---------------------------------------------------------------------
  // qrcode.stringToBytes
  //---------------------------------------------------------------------

  qrcode.stringToBytesFuncs = {
    'default' : function(s) {
      var bytes = [];
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charCodeAt(i);
        bytes.push(c & 0xff);
      }
      return bytes;
    }
  };

  qrcode.stringToBytes = qrcode.stringToBytesFuncs['default'];

  //---------------------------------------------------------------------
  // qrcode.createStringToBytes
  //---------------------------------------------------------------------

  /**
   * @param unicodeData base64 string of byte array.
   * [16bit Unicode],[16bit Bytes], ...
   * @param numChars
   */
  qrcode.createStringToBytes = function(unicodeData, numChars) {

    // create conversion map.

    var unicodeMap = function() {

      var bin = base64DecodeInputStream(unicodeData);
      var read = function() {
        var b = bin.read();
        if (b == -1) throw 'eof';
        return b;
      };

      var count = 0;
      var unicodeMap = {};
      while (true) {
        var b0 = bin.read();
        if (b0 == -1) break;
        var b1 = read();
        var b2 = read();
        var b3 = read();
        var k = String.fromCharCode( (b0 << 8) | b1);
        var v = (b2 << 8) | b3;
        unicodeMap[k] = v;
        count += 1;
      }
      if (count != numChars) {
        throw count + ' != ' + numChars;
      }

      return unicodeMap;
    }();

    var unknownChar = '?'.charCodeAt(0);

    return function(s) {
      var bytes = [];
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charCodeAt(i);
        if (c < 128) {
          bytes.push(c);
        } else {
          var b = unicodeMap[s.charAt(i)];
          if (typeof b == 'number') {
            if ( (b & 0xff) == b) {
              // 1byte
              bytes.push(b);
            } else {
              // 2bytes
              bytes.push(b >>> 8);
              bytes.push(b & 0xff);
            }
          } else {
            bytes.push(unknownChar);
          }
        }
      }
      return bytes;
    };
  };

  //---------------------------------------------------------------------
  // QRMode
  //---------------------------------------------------------------------

  var QRMode = {
    MODE_NUMBER :    1 << 0,
    MODE_ALPHA_NUM : 1 << 1,
    MODE_8BIT_BYTE : 1 << 2,
    MODE_KANJI :     1 << 3
  };

  //---------------------------------------------------------------------
  // QRErrorCorrectionLevel
  //---------------------------------------------------------------------

  var QRErrorCorrectionLevel = {
    L : 1,
    M : 0,
    Q : 3,
    H : 2
  };

  //---------------------------------------------------------------------
  // QRMaskPattern
  //---------------------------------------------------------------------

  var QRMaskPattern = {
    PATTERN000 : 0,
    PATTERN001 : 1,
    PATTERN010 : 2,
    PATTERN011 : 3,
    PATTERN100 : 4,
    PATTERN101 : 5,
    PATTERN110 : 6,
    PATTERN111 : 7
  };

  //---------------------------------------------------------------------
  // QRUtil
  //---------------------------------------------------------------------

  var QRUtil = function() {

    var PATTERN_POSITION_TABLE = [
      [],
      [6, 18],
      [6, 22],
      [6, 26],
      [6, 30],
      [6, 34],
      [6, 22, 38],
      [6, 24, 42],
      [6, 26, 46],
      [6, 28, 50],
      [6, 30, 54],
      [6, 32, 58],
      [6, 34, 62],
      [6, 26, 46, 66],
      [6, 26, 48, 70],
      [6, 26, 50, 74],
      [6, 30, 54, 78],
      [6, 30, 56, 82],
      [6, 30, 58, 86],
      [6, 34, 62, 90],
      [6, 28, 50, 72, 94],
      [6, 26, 50, 74, 98],
      [6, 30, 54, 78, 102],
      [6, 28, 54, 80, 106],
      [6, 32, 58, 84, 110],
      [6, 30, 58, 86, 114],
      [6, 34, 62, 90, 118],
      [6, 26, 50, 74, 98, 122],
      [6, 30, 54, 78, 102, 126],
      [6, 26, 52, 78, 104, 130],
      [6, 30, 56, 82, 108, 134],
      [6, 34, 60, 86, 112, 138],
      [6, 30, 58, 86, 114, 142],
      [6, 34, 62, 90, 118, 146],
      [6, 30, 54, 78, 102, 126, 150],
      [6, 24, 50, 76, 102, 128, 154],
      [6, 28, 54, 80, 106, 132, 158],
      [6, 32, 58, 84, 110, 136, 162],
      [6, 26, 54, 82, 110, 138, 166],
      [6, 30, 58, 86, 114, 142, 170]
    ];
    var G15 = (1 << 10) | (1 << 8) | (1 << 5) | (1 << 4) | (1 << 2) | (1 << 1) | (1 << 0);
    var G18 = (1 << 12) | (1 << 11) | (1 << 10) | (1 << 9) | (1 << 8) | (1 << 5) | (1 << 2) | (1 << 0);
    var G15_MASK = (1 << 14) | (1 << 12) | (1 << 10) | (1 << 4) | (1 << 1);

    var _this = {};

    var getBCHDigit = function(data) {
      var digit = 0;
      while (data != 0) {
        digit += 1;
        data >>>= 1;
      }
      return digit;
    };

    _this.getBCHTypeInfo = function(data) {
      var d = data << 10;
      while (getBCHDigit(d) - getBCHDigit(G15) >= 0) {
        d ^= (G15 << (getBCHDigit(d) - getBCHDigit(G15) ) );
      }
      return ( (data << 10) | d) ^ G15_MASK;
    };

    _this.getBCHTypeNumber = function(data) {
      var d = data << 12;
      while (getBCHDigit(d) - getBCHDigit(G18) >= 0) {
        d ^= (G18 << (getBCHDigit(d) - getBCHDigit(G18) ) );
      }
      return (data << 12) | d;
    };

    _this.getPatternPosition = function(typeNumber) {
      return PATTERN_POSITION_TABLE[typeNumber - 1];
    };

    _this.getMaskFunction = function(maskPattern) {

      switch (maskPattern) {

      case QRMaskPattern.PATTERN000 :
        return function(i, j) { return (i + j) % 2 == 0; };
      case QRMaskPattern.PATTERN001 :
        return function(i, j) { return i % 2 == 0; };
      case QRMaskPattern.PATTERN010 :
        return function(i, j) { return j % 3 == 0; };
      case QRMaskPattern.PATTERN011 :
        return function(i, j) { return (i + j) % 3 == 0; };
      case QRMaskPattern.PATTERN100 :
        return function(i, j) { return (Math.floor(i / 2) + Math.floor(j / 3) ) % 2 == 0; };
      case QRMaskPattern.PATTERN101 :
        return function(i, j) { return (i * j) % 2 + (i * j) % 3 == 0; };
      case QRMaskPattern.PATTERN110 :
        return function(i, j) { return ( (i * j) % 2 + (i * j) % 3) % 2 == 0; };
      case QRMaskPattern.PATTERN111 :
        return function(i, j) { return ( (i * j) % 3 + (i + j) % 2) % 2 == 0; };

      default :
        throw 'bad maskPattern:' + maskPattern;
      }
    };

    _this.getErrorCorrectPolynomial = function(errorCorrectLength) {
      var a = qrPolynomial([1], 0);
      for (var i = 0; i < errorCorrectLength; i += 1) {
        a = a.multiply(qrPolynomial([1, QRMath.gexp(i)], 0) );
      }
      return a;
    };

    _this.getLengthInBits = function(mode, type) {

      if (1 <= type && type < 10) {

        // 1 - 9

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 10;
        case QRMode.MODE_ALPHA_NUM : return 9;
        case QRMode.MODE_8BIT_BYTE : return 8;
        case QRMode.MODE_KANJI     : return 8;
        default :
          throw 'mode:' + mode;
        }

      } else if (type < 27) {

        // 10 - 26

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 12;
        case QRMode.MODE_ALPHA_NUM : return 11;
        case QRMode.MODE_8BIT_BYTE : return 16;
        case QRMode.MODE_KANJI     : return 10;
        default :
          throw 'mode:' + mode;
        }

      } else if (type < 41) {

        // 27 - 40

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 14;
        case QRMode.MODE_ALPHA_NUM : return 13;
        case QRMode.MODE_8BIT_BYTE : return 16;
        case QRMode.MODE_KANJI     : return 12;
        default :
          throw 'mode:' + mode;
        }

      } else {
        throw 'type:' + type;
      }
    };

    _this.getLostPoint = function(qrcode) {

      var moduleCount = qrcode.getModuleCount();

      var lostPoint = 0;

      // LEVEL1

      for (var row = 0; row < moduleCount; row += 1) {
        for (var col = 0; col < moduleCount; col += 1) {

          var sameCount = 0;
          var dark = qrcode.isDark(row, col);

          for (var r = -1; r <= 1; r += 1) {

            if (row + r < 0 || moduleCount <= row + r) {
              continue;
            }

            for (var c = -1; c <= 1; c += 1) {

              if (col + c < 0 || moduleCount <= col + c) {
                continue;
              }

              if (r == 0 && c == 0) {
                continue;
              }

              if (dark == qrcode.isDark(row + r, col + c) ) {
                sameCount += 1;
              }
            }
          }

          if (sameCount > 5) {
            lostPoint += (3 + sameCount - 5);
          }
        }
      };

      // LEVEL2

      for (var row = 0; row < moduleCount - 1; row += 1) {
        for (var col = 0; col < moduleCount - 1; col += 1) {
          var count = 0;
          if (qrcode.isDark(row, col) ) count += 1;
          if (qrcode.isDark(row + 1, col) ) count += 1;
          if (qrcode.isDark(row, col + 1) ) count += 1;
          if (qrcode.isDark(row + 1, col + 1) ) count += 1;
          if (count == 0 || count == 4) {
            lostPoint += 3;
          }
        }
      }

      // LEVEL3

      for (var row = 0; row < moduleCount; row += 1) {
        for (var col = 0; col < moduleCount - 6; col += 1) {
          if (qrcode.isDark(row, col)
              && !qrcode.isDark(row, col + 1)
              &&  qrcode.isDark(row, col + 2)
              &&  qrcode.isDark(row, col + 3)
              &&  qrcode.isDark(row, col + 4)
              && !qrcode.isDark(row, col + 5)
              &&  qrcode.isDark(row, col + 6) ) {
            lostPoint += 40;
          }
        }
      }

      for (var col = 0; col < moduleCount; col += 1) {
        for (var row = 0; row < moduleCount - 6; row += 1) {
          if (qrcode.isDark(row, col)
              && !qrcode.isDark(row + 1, col)
              &&  qrcode.isDark(row + 2, col)
              &&  qrcode.isDark(row + 3, col)
              &&  qrcode.isDark(row + 4, col)
              && !qrcode.isDark(row + 5, col)
              &&  qrcode.isDark(row + 6, col) ) {
            lostPoint += 40;
          }
        }
      }

      // LEVEL4

      var darkCount = 0;

      for (var col = 0; col < moduleCount; col += 1) {
        for (var row = 0; row < moduleCount; row += 1) {
          if (qrcode.isDark(row, col) ) {
            darkCount += 1;
          }
        }
      }

      var ratio = Math.abs(100 * darkCount / moduleCount / moduleCount - 50) / 5;
      lostPoint += ratio * 10;

      return lostPoint;
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // QRMath
  //---------------------------------------------------------------------

  var QRMath = function() {

    var EXP_TABLE = new Array(256);
    var LOG_TABLE = new Array(256);

    // initialize tables
    for (var i = 0; i < 8; i += 1) {
      EXP_TABLE[i] = 1 << i;
    }
    for (var i = 8; i < 256; i += 1) {
      EXP_TABLE[i] = EXP_TABLE[i - 4]
        ^ EXP_TABLE[i - 5]
        ^ EXP_TABLE[i - 6]
        ^ EXP_TABLE[i - 8];
    }
    for (var i = 0; i < 255; i += 1) {
      LOG_TABLE[EXP_TABLE[i] ] = i;
    }

    var _this = {};

    _this.glog = function(n) {

      if (n < 1) {
        throw 'glog(' + n + ')';
      }

      return LOG_TABLE[n];
    };

    _this.gexp = function(n) {

      while (n < 0) {
        n += 255;
      }

      while (n >= 256) {
        n -= 255;
      }

      return EXP_TABLE[n];
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // qrPolynomial
  //---------------------------------------------------------------------

  function qrPolynomial(num, shift) {

    if (typeof num.length == 'undefined') {
      throw num.length + '/' + shift;
    }

    var _num = function() {
      var offset = 0;
      while (offset < num.length && num[offset] == 0) {
        offset += 1;
      }
      var _num = new Array(num.length - offset + shift);
      for (var i = 0; i < num.length - offset; i += 1) {
        _num[i] = num[i + offset];
      }
      return _num;
    }();

    var _this = {};

    _this.getAt = function(index) {
      return _num[index];
    };

    _this.getLength = function() {
      return _num.length;
    };

    _this.multiply = function(e) {

      var num = new Array(_this.getLength() + e.getLength() - 1);

      for (var i = 0; i < _this.getLength(); i += 1) {
        for (var j = 0; j < e.getLength(); j += 1) {
          num[i + j] ^= QRMath.gexp(QRMath.glog(_this.getAt(i) ) + QRMath.glog(e.getAt(j) ) );
        }
      }

      return qrPolynomial(num, 0);
    };

    _this.mod = function(e) {

      if (_this.getLength() - e.getLength() < 0) {
        return _this;
      }

      var ratio = QRMath.glog(_this.getAt(0) ) - QRMath.glog(e.getAt(0) );

      var num = new Array(_this.getLength() );
      for (var i = 0; i < _this.getLength(); i += 1) {
        num[i] = _this.getAt(i);
      }

      for (var i = 0; i < e.getLength(); i += 1) {
        num[i] ^= QRMath.gexp(QRMath.glog(e.getAt(i) ) + ratio);
      }

      // recursive call
      return qrPolynomial(num, 0).mod(e);
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // QRRSBlock
  //---------------------------------------------------------------------

  var QRRSBlock = function() {

    var RS_BLOCK_TABLE = [

      // L
      // M
      // Q
      // H

      // 1
      [1, 26, 19],
      [1, 26, 16],
      [1, 26, 13],
      [1, 26, 9],

      // 2
      [1, 44, 34],
      [1, 44, 28],
      [1, 44, 22],
      [1, 44, 16],

      // 3
      [1, 70, 55],
      [1, 70, 44],
      [2, 35, 17],
      [2, 35, 13],

      // 4
      [1, 100, 80],
      [2, 50, 32],
      [2, 50, 24],
      [4, 25, 9],

      // 5
      [1, 134, 108],
      [2, 67, 43],
      [2, 33, 15, 2, 34, 16],
      [2, 33, 11, 2, 34, 12],

      // 6
      [2, 86, 68],
      [4, 43, 27],
      [4, 43, 19],
      [4, 43, 15],

      // 7
      [2, 98, 78],
      [4, 49, 31],
      [2, 32, 14, 4, 33, 15],
      [4, 39, 13, 1, 40, 14],

      // 8
      [2, 121, 97],
      [2, 60, 38, 2, 61, 39],
      [4, 40, 18, 2, 41, 19],
      [4, 40, 14, 2, 41, 15],

      // 9
      [2, 146, 116],
      [3, 58, 36, 2, 59, 37],
      [4, 36, 16, 4, 37, 17],
      [4, 36, 12, 4, 37, 13],

      // 10
      [2, 86, 68, 2, 87, 69],
      [4, 69, 43, 1, 70, 44],
      [6, 43, 19, 2, 44, 20],
      [6, 43, 15, 2, 44, 16],

      // 11
      [4, 101, 81],
      [1, 80, 50, 4, 81, 51],
      [4, 50, 22, 4, 51, 23],
      [3, 36, 12, 8, 37, 13],

      // 12
      [2, 116, 92, 2, 117, 93],
      [6, 58, 36, 2, 59, 37],
      [4, 46, 20, 6, 47, 21],
      [7, 42, 14, 4, 43, 15],

      // 13
      [4, 133, 107],
      [8, 59, 37, 1, 60, 38],
      [8, 44, 20, 4, 45, 21],
      [12, 33, 11, 4, 34, 12],

      // 14
      [3, 145, 115, 1, 146, 116],
      [4, 64, 40, 5, 65, 41],
      [11, 36, 16, 5, 37, 17],
      [11, 36, 12, 5, 37, 13],

      // 15
      [5, 109, 87, 1, 110, 88],
      [5, 65, 41, 5, 66, 42],
      [5, 54, 24, 7, 55, 25],
      [11, 36, 12, 7, 37, 13],

      // 16
      [5, 122, 98, 1, 123, 99],
      [7, 73, 45, 3, 74, 46],
      [15, 43, 19, 2, 44, 20],
      [3, 45, 15, 13, 46, 16],

      // 17
      [1, 135, 107, 5, 136, 108],
      [10, 74, 46, 1, 75, 47],
      [1, 50, 22, 15, 51, 23],
      [2, 42, 14, 17, 43, 15],

      // 18
      [5, 150, 120, 1, 151, 121],
      [9, 69, 43, 4, 70, 44],
      [17, 50, 22, 1, 51, 23],
      [2, 42, 14, 19, 43, 15],

      // 19
      [3, 141, 113, 4, 142, 114],
      [3, 70, 44, 11, 71, 45],
      [17, 47, 21, 4, 48, 22],
      [9, 39, 13, 16, 40, 14],

      // 20
      [3, 135, 107, 5, 136, 108],
      [3, 67, 41, 13, 68, 42],
      [15, 54, 24, 5, 55, 25],
      [15, 43, 15, 10, 44, 16],

      // 21
      [4, 144, 116, 4, 145, 117],
      [17, 68, 42],
      [17, 50, 22, 6, 51, 23],
      [19, 46, 16, 6, 47, 17],

      // 22
      [2, 139, 111, 7, 140, 112],
      [17, 74, 46],
      [7, 54, 24, 16, 55, 25],
      [34, 37, 13],

      // 23
      [4, 151, 121, 5, 152, 122],
      [4, 75, 47, 14, 76, 48],
      [11, 54, 24, 14, 55, 25],
      [16, 45, 15, 14, 46, 16],

      // 24
      [6, 147, 117, 4, 148, 118],
      [6, 73, 45, 14, 74, 46],
      [11, 54, 24, 16, 55, 25],
      [30, 46, 16, 2, 47, 17],

      // 25
      [8, 132, 106, 4, 133, 107],
      [8, 75, 47, 13, 76, 48],
      [7, 54, 24, 22, 55, 25],
      [22, 45, 15, 13, 46, 16],

      // 26
      [10, 142, 114, 2, 143, 115],
      [19, 74, 46, 4, 75, 47],
      [28, 50, 22, 6, 51, 23],
      [33, 46, 16, 4, 47, 17],

      // 27
      [8, 152, 122, 4, 153, 123],
      [22, 73, 45, 3, 74, 46],
      [8, 53, 23, 26, 54, 24],
      [12, 45, 15, 28, 46, 16],

      // 28
      [3, 147, 117, 10, 148, 118],
      [3, 73, 45, 23, 74, 46],
      [4, 54, 24, 31, 55, 25],
      [11, 45, 15, 31, 46, 16],

      // 29
      [7, 146, 116, 7, 147, 117],
      [21, 73, 45, 7, 74, 46],
      [1, 53, 23, 37, 54, 24],
      [19, 45, 15, 26, 46, 16],

      // 30
      [5, 145, 115, 10, 146, 116],
      [19, 75, 47, 10, 76, 48],
      [15, 54, 24, 25, 55, 25],
      [23, 45, 15, 25, 46, 16],

      // 31
      [13, 145, 115, 3, 146, 116],
      [2, 74, 46, 29, 75, 47],
      [42, 54, 24, 1, 55, 25],
      [23, 45, 15, 28, 46, 16],

      // 32
      [17, 145, 115],
      [10, 74, 46, 23, 75, 47],
      [10, 54, 24, 35, 55, 25],
      [19, 45, 15, 35, 46, 16],

      // 33
      [17, 145, 115, 1, 146, 116],
      [14, 74, 46, 21, 75, 47],
      [29, 54, 24, 19, 55, 25],
      [11, 45, 15, 46, 46, 16],

      // 34
      [13, 145, 115, 6, 146, 116],
      [14, 74, 46, 23, 75, 47],
      [44, 54, 24, 7, 55, 25],
      [59, 46, 16, 1, 47, 17],

      // 35
      [12, 151, 121, 7, 152, 122],
      [12, 75, 47, 26, 76, 48],
      [39, 54, 24, 14, 55, 25],
      [22, 45, 15, 41, 46, 16],

      // 36
      [6, 151, 121, 14, 152, 122],
      [6, 75, 47, 34, 76, 48],
      [46, 54, 24, 10, 55, 25],
      [2, 45, 15, 64, 46, 16],

      // 37
      [17, 152, 122, 4, 153, 123],
      [29, 74, 46, 14, 75, 47],
      [49, 54, 24, 10, 55, 25],
      [24, 45, 15, 46, 46, 16],

      // 38
      [4, 152, 122, 18, 153, 123],
      [13, 74, 46, 32, 75, 47],
      [48, 54, 24, 14, 55, 25],
      [42, 45, 15, 32, 46, 16],

      // 39
      [20, 147, 117, 4, 148, 118],
      [40, 75, 47, 7, 76, 48],
      [43, 54, 24, 22, 55, 25],
      [10, 45, 15, 67, 46, 16],

      // 40
      [19, 148, 118, 6, 149, 119],
      [18, 75, 47, 31, 76, 48],
      [34, 54, 24, 34, 55, 25],
      [20, 45, 15, 61, 46, 16]
    ];

    var qrRSBlock = function(totalCount, dataCount) {
      var _this = {};
      _this.totalCount = totalCount;
      _this.dataCount = dataCount;
      return _this;
    };

    var _this = {};

    var getRsBlockTable = function(typeNumber, errorCorrectionLevel) {

      switch(errorCorrectionLevel) {
      case QRErrorCorrectionLevel.L :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 0];
      case QRErrorCorrectionLevel.M :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 1];
      case QRErrorCorrectionLevel.Q :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 2];
      case QRErrorCorrectionLevel.H :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 3];
      default :
        return undefined;
      }
    };

    _this.getRSBlocks = function(typeNumber, errorCorrectionLevel) {

      var rsBlock = getRsBlockTable(typeNumber, errorCorrectionLevel);

      if (typeof rsBlock == 'undefined') {
        throw 'bad rs block @ typeNumber:' + typeNumber +
            '/errorCorrectionLevel:' + errorCorrectionLevel;
      }

      var length = rsBlock.length / 3;

      var list = [];

      for (var i = 0; i < length; i += 1) {

        var count = rsBlock[i * 3 + 0];
        var totalCount = rsBlock[i * 3 + 1];
        var dataCount = rsBlock[i * 3 + 2];

        for (var j = 0; j < count; j += 1) {
          list.push(qrRSBlock(totalCount, dataCount) );
        }
      }

      return list;
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // qrBitBuffer
  //---------------------------------------------------------------------

  var qrBitBuffer = function() {

    var _buffer = [];
    var _length = 0;

    var _this = {};

    _this.getBuffer = function() {
      return _buffer;
    };

    _this.getAt = function(index) {
      var bufIndex = Math.floor(index / 8);
      return ( (_buffer[bufIndex] >>> (7 - index % 8) ) & 1) == 1;
    };

    _this.put = function(num, length) {
      for (var i = 0; i < length; i += 1) {
        _this.putBit( ( (num >>> (length - i - 1) ) & 1) == 1);
      }
    };

    _this.getLengthInBits = function() {
      return _length;
    };

    _this.putBit = function(bit) {

      var bufIndex = Math.floor(_length / 8);
      if (_buffer.length <= bufIndex) {
        _buffer.push(0);
      }

      if (bit) {
        _buffer[bufIndex] |= (0x80 >>> (_length % 8) );
      }

      _length += 1;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrNumber
  //---------------------------------------------------------------------

  var qrNumber = function(data) {

    var _mode = QRMode.MODE_NUMBER;
    var _data = data;

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _data.length;
    };

    _this.write = function(buffer) {

      var data = _data;

      var i = 0;

      while (i + 2 < data.length) {
        buffer.put(strToNum(data.substring(i, i + 3) ), 10);
        i += 3;
      }

      if (i < data.length) {
        if (data.length - i == 1) {
          buffer.put(strToNum(data.substring(i, i + 1) ), 4);
        } else if (data.length - i == 2) {
          buffer.put(strToNum(data.substring(i, i + 2) ), 7);
        }
      }
    };

    var strToNum = function(s) {
      var num = 0;
      for (var i = 0; i < s.length; i += 1) {
        num = num * 10 + chatToNum(s.charAt(i) );
      }
      return num;
    };

    var chatToNum = function(c) {
      if ('0' <= c && c <= '9') {
        return c.charCodeAt(0) - '0'.charCodeAt(0);
      }
      throw 'illegal char :' + c;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrAlphaNum
  //---------------------------------------------------------------------

  var qrAlphaNum = function(data) {

    var _mode = QRMode.MODE_ALPHA_NUM;
    var _data = data;

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _data.length;
    };

    _this.write = function(buffer) {

      var s = _data;

      var i = 0;

      while (i + 1 < s.length) {
        buffer.put(
          getCode(s.charAt(i) ) * 45 +
          getCode(s.charAt(i + 1) ), 11);
        i += 2;
      }

      if (i < s.length) {
        buffer.put(getCode(s.charAt(i) ), 6);
      }
    };

    var getCode = function(c) {

      if ('0' <= c && c <= '9') {
        return c.charCodeAt(0) - '0'.charCodeAt(0);
      } else if ('A' <= c && c <= 'Z') {
        return c.charCodeAt(0) - 'A'.charCodeAt(0) + 10;
      } else {
        switch (c) {
        case ' ' : return 36;
        case '$' : return 37;
        case '%' : return 38;
        case '*' : return 39;
        case '+' : return 40;
        case '-' : return 41;
        case '.' : return 42;
        case '/' : return 43;
        case ':' : return 44;
        default :
          throw 'illegal char :' + c;
        }
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qr8BitByte
  //---------------------------------------------------------------------

  var qr8BitByte = function(data) {

    var _mode = QRMode.MODE_8BIT_BYTE;
    var _data = data;
    var _bytes = qrcode.stringToBytes(data);

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _bytes.length;
    };

    _this.write = function(buffer) {
      for (var i = 0; i < _bytes.length; i += 1) {
        buffer.put(_bytes[i], 8);
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrKanji
  //---------------------------------------------------------------------

  var qrKanji = function(data) {

    var _mode = QRMode.MODE_KANJI;
    var _data = data;

    var stringToBytes = qrcode.stringToBytesFuncs['SJIS'];
    if (!stringToBytes) {
      throw 'sjis not supported.';
    }
    !function(c, code) {
      // self test for sjis support.
      var test = stringToBytes(c);
      if (test.length != 2 || ( (test[0] << 8) | test[1]) != code) {
        throw 'sjis not supported.';
      }
    }('\u53cb', 0x9746);

    var _bytes = stringToBytes(data);

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return ~~(_bytes.length / 2);
    };

    _this.write = function(buffer) {

      var data = _bytes;

      var i = 0;

      while (i + 1 < data.length) {

        var c = ( (0xff & data[i]) << 8) | (0xff & data[i + 1]);

        if (0x8140 <= c && c <= 0x9FFC) {
          c -= 0x8140;
        } else if (0xE040 <= c && c <= 0xEBBF) {
          c -= 0xC140;
        } else {
          throw 'illegal char at ' + (i + 1) + '/' + c;
        }

        c = ( (c >>> 8) & 0xff) * 0xC0 + (c & 0xff);

        buffer.put(c, 13);

        i += 2;
      }

      if (i < data.length) {
        throw 'illegal char at ' + (i + 1);
      }
    };

    return _this;
  };

  //=====================================================================
  // GIF Support etc.
  //

  //---------------------------------------------------------------------
  // byteArrayOutputStream
  //---------------------------------------------------------------------

  var byteArrayOutputStream = function() {

    var _bytes = [];

    var _this = {};

    _this.writeByte = function(b) {
      _bytes.push(b & 0xff);
    };

    _this.writeShort = function(i) {
      _this.writeByte(i);
      _this.writeByte(i >>> 8);
    };

    _this.writeBytes = function(b, off, len) {
      off = off || 0;
      len = len || b.length;
      for (var i = 0; i < len; i += 1) {
        _this.writeByte(b[i + off]);
      }
    };

    _this.writeString = function(s) {
      for (var i = 0; i < s.length; i += 1) {
        _this.writeByte(s.charCodeAt(i) );
      }
    };

    _this.toByteArray = function() {
      return _bytes;
    };

    _this.toString = function() {
      var s = '';
      s += '[';
      for (var i = 0; i < _bytes.length; i += 1) {
        if (i > 0) {
          s += ',';
        }
        s += _bytes[i];
      }
      s += ']';
      return s;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // base64EncodeOutputStream
  //---------------------------------------------------------------------

  var base64EncodeOutputStream = function() {

    var _buffer = 0;
    var _buflen = 0;
    var _length = 0;
    var _base64 = '';

    var _this = {};

    var writeEncoded = function(b) {
      _base64 += String.fromCharCode(encode(b & 0x3f) );
    };

    var encode = function(n) {
      if (n < 0) {
        // error.
      } else if (n < 26) {
        return 0x41 + n;
      } else if (n < 52) {
        return 0x61 + (n - 26);
      } else if (n < 62) {
        return 0x30 + (n - 52);
      } else if (n == 62) {
        return 0x2b;
      } else if (n == 63) {
        return 0x2f;
      }
      throw 'n:' + n;
    };

    _this.writeByte = function(n) {

      _buffer = (_buffer << 8) | (n & 0xff);
      _buflen += 8;
      _length += 1;

      while (_buflen >= 6) {
        writeEncoded(_buffer >>> (_buflen - 6) );
        _buflen -= 6;
      }
    };

    _this.flush = function() {

      if (_buflen > 0) {
        writeEncoded(_buffer << (6 - _buflen) );
        _buffer = 0;
        _buflen = 0;
      }

      if (_length % 3 != 0) {
        // padding
        var padlen = 3 - _length % 3;
        for (var i = 0; i < padlen; i += 1) {
          _base64 += '=';
        }
      }
    };

    _this.toString = function() {
      return _base64;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // base64DecodeInputStream
  //---------------------------------------------------------------------

  var base64DecodeInputStream = function(str) {

    var _str = str;
    var _pos = 0;
    var _buffer = 0;
    var _buflen = 0;

    var _this = {};

    _this.read = function() {

      while (_buflen < 8) {

        if (_pos >= _str.length) {
          if (_buflen == 0) {
            return -1;
          }
          throw 'unexpected end of file./' + _buflen;
        }

        var c = _str.charAt(_pos);
        _pos += 1;

        if (c == '=') {
          _buflen = 0;
          return -1;
        } else if (c.match(/^\s$/) ) {
          // ignore if whitespace.
          continue;
        }

        _buffer = (_buffer << 6) | decode(c.charCodeAt(0) );
        _buflen += 6;
      }

      var n = (_buffer >>> (_buflen - 8) ) & 0xff;
      _buflen -= 8;
      return n;
    };

    var decode = function(c) {
      if (0x41 <= c && c <= 0x5a) {
        return c - 0x41;
      } else if (0x61 <= c && c <= 0x7a) {
        return c - 0x61 + 26;
      } else if (0x30 <= c && c <= 0x39) {
        return c - 0x30 + 52;
      } else if (c == 0x2b) {
        return 62;
      } else if (c == 0x2f) {
        return 63;
      } else {
        throw 'c:' + c;
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // gifImage (B/W)
  //---------------------------------------------------------------------

  var gifImage = function(width, height) {

    var _width = width;
    var _height = height;
    var _data = new Array(width * height);

    var _this = {};

    _this.setPixel = function(x, y, pixel) {
      _data[y * _width + x] = pixel;
    };

    _this.write = function(out) {

      //---------------------------------
      // GIF Signature

      out.writeString('GIF87a');

      //---------------------------------
      // Screen Descriptor

      out.writeShort(_width);
      out.writeShort(_height);

      out.writeByte(0x80); // 2bit
      out.writeByte(0);
      out.writeByte(0);

      //---------------------------------
      // Global Color Map

      // black
      out.writeByte(0x00);
      out.writeByte(0x00);
      out.writeByte(0x00);

      // white
      out.writeByte(0xff);
      out.writeByte(0xff);
      out.writeByte(0xff);

      //---------------------------------
      // Image Descriptor

      out.writeString(',');
      out.writeShort(0);
      out.writeShort(0);
      out.writeShort(_width);
      out.writeShort(_height);
      out.writeByte(0);

      //---------------------------------
      // Local Color Map

      //---------------------------------
      // Raster Data

      var lzwMinCodeSize = 2;
      var raster = getLZWRaster(lzwMinCodeSize);

      out.writeByte(lzwMinCodeSize);

      var offset = 0;

      while (raster.length - offset > 255) {
        out.writeByte(255);
        out.writeBytes(raster, offset, 255);
        offset += 255;
      }

      out.writeByte(raster.length - offset);
      out.writeBytes(raster, offset, raster.length - offset);
      out.writeByte(0x00);

      //---------------------------------
      // GIF Terminator
      out.writeString(';');
    };

    var bitOutputStream = function(out) {

      var _out = out;
      var _bitLength = 0;
      var _bitBuffer = 0;

      var _this = {};

      _this.write = function(data, length) {

        if ( (data >>> length) != 0) {
          throw 'length over';
        }

        while (_bitLength + length >= 8) {
          _out.writeByte(0xff & ( (data << _bitLength) | _bitBuffer) );
          length -= (8 - _bitLength);
          data >>>= (8 - _bitLength);
          _bitBuffer = 0;
          _bitLength = 0;
        }

        _bitBuffer = (data << _bitLength) | _bitBuffer;
        _bitLength = _bitLength + length;
      };

      _this.flush = function() {
        if (_bitLength > 0) {
          _out.writeByte(_bitBuffer);
        }
      };

      return _this;
    };

    var getLZWRaster = function(lzwMinCodeSize) {

      var clearCode = 1 << lzwMinCodeSize;
      var endCode = (1 << lzwMinCodeSize) + 1;
      var bitLength = lzwMinCodeSize + 1;

      // Setup LZWTable
      var table = lzwTable();

      for (var i = 0; i < clearCode; i += 1) {
        table.add(String.fromCharCode(i) );
      }
      table.add(String.fromCharCode(clearCode) );
      table.add(String.fromCharCode(endCode) );

      var byteOut = byteArrayOutputStream();
      var bitOut = bitOutputStream(byteOut);

      // clear code
      bitOut.write(clearCode, bitLength);

      var dataIndex = 0;

      var s = String.fromCharCode(_data[dataIndex]);
      dataIndex += 1;

      while (dataIndex < _data.length) {

        var c = String.fromCharCode(_data[dataIndex]);
        dataIndex += 1;

        if (table.contains(s + c) ) {

          s = s + c;

        } else {

          bitOut.write(table.indexOf(s), bitLength);

          if (table.size() < 0xfff) {

            if (table.size() == (1 << bitLength) ) {
              bitLength += 1;
            }

            table.add(s + c);
          }

          s = c;
        }
      }

      bitOut.write(table.indexOf(s), bitLength);

      // end code
      bitOut.write(endCode, bitLength);

      bitOut.flush();

      return byteOut.toByteArray();
    };

    var lzwTable = function() {

      var _map = {};
      var _size = 0;

      var _this = {};

      _this.add = function(key) {
        if (_this.contains(key) ) {
          throw 'dup key:' + key;
        }
        _map[key] = _size;
        _size += 1;
      };

      _this.size = function() {
        return _size;
      };

      _this.indexOf = function(key) {
        return _map[key];
      };

      _this.contains = function(key) {
        return typeof _map[key] != 'undefined';
      };

      return _this;
    };

    return _this;
  };

  var createDataURL = function(width, height, getPixel) {
    var gif = gifImage(width, height);
    for (var y = 0; y < height; y += 1) {
      for (var x = 0; x < width; x += 1) {
        gif.setPixel(x, y, getPixel(x, y) );
      }
    }

    var b = byteArrayOutputStream();
    gif.write(b);

    var base64 = base64EncodeOutputStream();
    var bytes = b.toByteArray();
    for (var i = 0; i < bytes.length; i += 1) {
      base64.writeByte(bytes[i]);
    }
    base64.flush();

    return 'data:image/gif;base64,' + base64;
  };

  //---------------------------------------------------------------------
  // returns qrcode function.

  return qrcode;
}();

// multibyte support
!function() {

  qrcode.stringToBytesFuncs['UTF-8'] = function(s) {
    // http://stackoverflow.com/questions/18729405/how-to-convert-utf8-string-to-byte-array
    function toUTF8Array(str) {
      var utf8 = [];
      for (var i=0; i < str.length; i++) {
        var charcode = str.charCodeAt(i);
        if (charcode < 0x80) utf8.push(charcode);
        else if (charcode < 0x800) {
          utf8.push(0xc0 | (charcode >> 6),
              0x80 | (charcode & 0x3f));
        }
        else if (charcode < 0xd800 || charcode >= 0xe000) {
          utf8.push(0xe0 | (charcode >> 12),
              0x80 | ((charcode>>6) & 0x3f),
              0x80 | (charcode & 0x3f));
        }
        // surrogate pair
        else {
          i++;
          // UTF-16 encodes 0x10000-0x10FFFF by
          // subtracting 0x10000 and splitting the
          // 20 bits of 0x0-0xFFFFF into two halves
          charcode = 0x10000 + (((charcode & 0x3ff)<<10)
            | (str.charCodeAt(i) & 0x3ff));
          utf8.push(0xf0 | (charcode >>18),
              0x80 | ((charcode>>12) & 0x3f),
              0x80 | ((charcode>>6) & 0x3f),
              0x80 | (charcode & 0x3f));
        }
      }
      return utf8;
    }
    return toUTF8Array(s);
  };

}();
    qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
    return qrcode;
  })();

  /* ── Íconos: Simple Icons (CC0) para marcas, Lucide (ISC) el resto ──── */
  var ICONS = {"whatsapp":{"fill":true,"els":[["path",{"d":"M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"}]]},"linkedin":{"fill":true,"els":[["path",{"d":"M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"}]]},"instagram":{"fill":true,"els":[["path",{"d":"M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077"}]]},"mail":{"fill":false,"els":[["rect",{"width":"20","height":"16","x":"2","y":"4","rx":"2"}],["path",{"d":"m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"}]]},"globe":{"fill":false,"els":[["circle",{"cx":"12","cy":"12","r":"10"}],["path",{"d":"M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"}],["path",{"d":"M2 12h20"}]]},"phone":{"fill":false,"els":[["path",{"d":"M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"}]]},"map-pin":{"fill":false,"els":[["path",{"d":"M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"}],["circle",{"cx":"12","cy":"10","r":"3"}]]},"user-plus":{"fill":false,"els":[["path",{"d":"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"}],["circle",{"cx":"9","cy":"7","r":"4"}],["line",{"x1":"19","x2":"19","y1":"8","y2":"14"}],["line",{"x1":"22","x2":"16","y1":"11","y2":"11"}]]},"share-2":{"fill":false,"els":[["circle",{"cx":"18","cy":"5","r":"3"}],["circle",{"cx":"6","cy":"12","r":"3"}],["circle",{"cx":"18","cy":"19","r":"3"}],["line",{"x1":"8.59","x2":"15.42","y1":"13.51","y2":"17.49"}],["line",{"x1":"15.41","x2":"8.59","y1":"6.51","y2":"10.49"}]]},"download":{"fill":false,"els":[["path",{"d":"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"}],["polyline",{"points":"7 10 12 15 17 10"}],["line",{"x1":"12","x2":"12","y1":"15","y2":"3"}]]},"check":{"fill":false,"els":[["path",{"d":"M20 6 9 17l-5-5"}]]},"qr-code":{"fill":false,"els":[["rect",{"width":"5","height":"5","x":"3","y":"3","rx":"1"}],["rect",{"width":"5","height":"5","x":"16","y":"3","rx":"1"}],["rect",{"width":"5","height":"5","x":"3","y":"16","rx":"1"}],["path",{"d":"M21 16h-3a2 2 0 0 0-2 2v3"}],["path",{"d":"M21 21v.01"}],["path",{"d":"M12 7v3a2 2 0 0 1-2 2H7"}],["path",{"d":"M3 12h.01"}],["path",{"d":"M12 3h.01"}],["path",{"d":"M12 16v.01"}],["path",{"d":"M16 12h1"}],["path",{"d":"M21 12v.01"}],["path",{"d":"M12 21v-1"}]]},"chevron-right":{"fill":false,"els":[["path",{"d":"m9 18 6-6-6-6"}]]},"copy":{"fill":false,"els":[["rect",{"width":"14","height":"14","x":"8","y":"8","rx":"2","ry":"2"}],["path",{"d":"M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"}]]},"moon":{"fill":false,"els":[["path",{"d":"M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"}]]},"sun":{"fill":false,"els":[["circle",{"cx":"12","cy":"12","r":"4"}],["path",{"d":"M12 2v2"}],["path",{"d":"M12 20v2"}],["path",{"d":"m4.93 4.93 1.41 1.41"}],["path",{"d":"m17.66 17.66 1.41 1.41"}],["path",{"d":"M2 12h2"}],["path",{"d":"M20 12h2"}],["path",{"d":"m6.34 17.66-1.41 1.41"}],["path",{"d":"m19.07 4.93-1.41 1.41"}]]},"contact":{"fill":false,"els":[["path",{"d":"M16 2v2"}],["path",{"d":"M7 22v-2a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v2"}],["path",{"d":"M8 2v2"}],["circle",{"cx":"12","cy":"11","r":"3"}],["rect",{"x":"3","y":"4","width":"18","height":"18","rx":"2"}]]},"id-card":{"fill":false,"els":[["path",{"d":"M16 10h2"}],["path",{"d":"M16 14h2"}],["path",{"d":"M6.17 15a3 3 0 0 1 5.66 0"}],["circle",{"cx":"9","cy":"11","r":"2"}],["rect",{"x":"2","y":"5","width":"20","height":"14","rx":"2"}]]},"rotate-cw":{"fill":false,"els":[["path",{"d":"M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"}],["path",{"d":"M21 3v5h-5"}]]},"repeat":{"fill":false,"els":[["path",{"d":"m17 2 4 4-4 4"}],["path",{"d":"M3 11v-1a4 4 0 0 1 4-4h14"}],["path",{"d":"m7 22-4-4 4-4"}],["path",{"d":"M21 13v1a4 4 0 0 1-4 4H3"}]]},"printer":{"fill":false,"els":[["path",{"d":"M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"}],["path",{"d":"M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6"}],["rect",{"x":"6","y":"14","width":"12","height":"8","rx":"1"}]]},"nfc":{"fill":false,"els":[["path",{"d":"M6 8.32a7.43 7.43 0 0 1 0 7.36"}],["path",{"d":"M9.46 6.21a11.76 11.76 0 0 1 0 11.58"}],["path",{"d":"M12.91 4.1a15.91 15.91 0 0 1 .01 15.8"}],["path",{"d":"M16.37 2a20.16 20.16 0 0 1 0 20"}]]},"upload":{"fill":false,"els":[["path",{"d":"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"}],["polyline",{"points":"17 8 12 3 7 8"}],["line",{"x1":"12","x2":"12","y1":"3","y2":"15"}]]},"link":{"fill":false,"els":[["path",{"d":"M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"}],["path",{"d":"M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"}]]},"external-link":{"fill":false,"els":[["path",{"d":"M15 3h6v6"}],["path",{"d":"M10 14 21 3"}],["path",{"d":"M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"}]]},"smartphone":{"fill":false,"els":[["rect",{"width":"14","height":"20","x":"5","y":"2","rx":"2","ry":"2"}],["path",{"d":"M12 18h.01"}]]},"monitor":{"fill":false,"els":[["rect",{"width":"20","height":"14","x":"2","y":"3","rx":"2"}],["line",{"x1":"8","x2":"16","y1":"21","y2":"21"}],["line",{"x1":"12","x2":"12","y1":"17","y2":"21"}]]},"eye":{"fill":false,"els":[["path",{"d":"M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"}],["circle",{"cx":"12","cy":"12","r":"3"}]]},"file-code":{"fill":false,"els":[["path",{"d":"M10 12.5 8 15l2 2.5"}],["path",{"d":"m14 12.5 2 2.5-2 2.5"}],["path",{"d":"M14 2v4a2 2 0 0 0 2 2h4"}],["path",{"d":"M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7z"}]]},"trash-2":{"fill":false,"els":[["path",{"d":"M3 6h18"}],["path",{"d":"M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"}],["path",{"d":"M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"}],["line",{"x1":"10","x2":"10","y1":"11","y2":"17"}],["line",{"x1":"14","x2":"14","y1":"11","y2":"17"}]]},"image":{"fill":false,"els":[["rect",{"width":"18","height":"18","x":"3","y":"3","rx":"2","ry":"2"}],["circle",{"cx":"9","cy":"9","r":"2"}],["path",{"d":"m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"}]]},"send":{"fill":false,"els":[["path",{"d":"M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"}],["path",{"d":"m21.854 2.147-10.94 10.939"}]]},"wallet":{"fill":false,"els":[["path",{"d":"M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"}],["path",{"d":"M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"}]]},"users":{"fill":false,"els":[["path",{"d":"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"}],["circle",{"cx":"9","cy":"7","r":"4"}],["path",{"d":"M22 21v-2a4 4 0 0 0-3-3.87"}],["path",{"d":"M16 3.13a4 4 0 0 1 0 7.75"}]]},"sparkles":{"fill":false,"els":[["path",{"d":"M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"}],["path",{"d":"M20 3v4"}],["path",{"d":"M22 5h-4"}],["path",{"d":"M4 17v2"}],["path",{"d":"M5 18H3"}]]},"bell":{"fill":false,"els":[["path",{"d":"M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"}],["path",{"d":"M10.3 21a1.94 1.94 0 0 0 3.4 0"}]]},"lock":{"fill":false,"els":[["rect",{"width":"18","height":"11","x":"3","y":"11","rx":"2","ry":"2"}],["path",{"d":"M7 11V7a5 5 0 0 1 10 0v4"}]]}};

  var SVGNS = 'http://www.w3.org/2000/svg';
  var VERSION = "2.4.0";

  /* ── Perfil por defecto: Bryan Valdes Ch. · FIGIT.ai ────────────────── */
  var DEFAULT_PROFILE = {
    name: 'Bryan Valdes Ch.',
    firstName: 'Bryan',
    lastName: 'Valdes Chacana',
    title: 'CEO · Fundador',
    company: 'FIGIT.ai',
    tagline: 'Transformando el futuro con Inteligencia Artificial y ecosistemas digitales.',
    phone: '+56 9 8716 1097',
    whatsapp: '56987161097',
    whatsappMsg: 'Hola Bryan, un gusto saludarte. Te contacto desde tu tarjeta digital FIGIT.ai',
    email: 'bvaldes@figit.ai',
    website: 'https://figit.ai',
    linkedin: 'https://www.linkedin.com/in/bryan-vald%C3%A9s-chacana/',
    instagram: 'https://www.instagram.com/figit.chile/',
    address: 'Av. Larraín 5862, Piso 13, La Reina, Santiago, Región Metropolitana',
    city: 'Santiago',
    region: 'Región Metropolitana',
    country: 'Chile',
    photo: 'asset:photo.jpg',
    logo: 'asset:logo-full.png',
    logoMark: 'asset:logo-mark.png',
    logoWord: 'asset:logo-word.png',
    publicUrl: '',
    cardId: 'FIGIT-EXEC-001',
    motto: 'Inteligencia Artificial Estratégica, Modelos Predictivos y Automatización de Alto Impacto.',
    location: 'Santiago, Chile',
    hashtag: '#AIChile',
    font: '',
    brandId: '',
    brandName: '',
    // Inglés (v1.2): si están vacíos, la tarjeta en inglés usa el texto en español.
    titleEn: 'CEO · Founder',
    taglineEn: 'Shaping the future with Artificial Intelligence and digital ecosystems.',
    whatsappMsgEn: "Hi Bryan, great to connect. I'm reaching out from your FIGIT.ai digital card",
    mottoEn: 'Strategic Artificial Intelligence, Predictive Models and High-Impact Automation.',
    leadForm: 'on',
    stats: 'on',
    // Wallet (v2.0): enlaces a un pase YA firmado (ver tools/wallet.mjs). Solo
    // guardan la tarjeta de contacto; nada que ver con pagos.
    walletApple: '',
    walletGoogle: '',
    theme: { primary: '#0052FF', ink: '#0D366B', soft: '#DDF0FF', accent: '#00D2FF' }
  };

  /* Plantilla en blanco (v1.2): lo que recibe una tarjeta nueva de otra
     persona u otra empresa. Nada de los datos de Bryan ni de FIGIT. */
  var EMPTY_PROFILE = (function () {
    var e = {};
    Object.keys(DEFAULT_PROFILE).forEach(function (k) { e[k] = k === 'theme' ? DEFAULT_PROFILE.theme : ''; });
    e.leadForm = 'on';
    e.stats = 'on';
    return e;
  })();

  var FIELDS = ['name', 'firstName', 'lastName', 'title', 'company', 'tagline', 'phone', 'whatsapp',
    'whatsappMsg', 'email', 'website', 'linkedin', 'instagram', 'address', 'city', 'region', 'country',
    'photo', 'logo', 'logoMark', 'logoWord', 'publicUrl', 'cardId', 'motto', 'location', 'hashtag', 'font', 'brandId', 'brandName',
    'titleEn', 'taglineEn', 'whatsappMsgEn', 'mottoEn', 'leadForm', 'stats', 'walletApple', 'walletGoogle'];

  function str(v, max) {
    if (v === null || v === undefined) return '';
    var s = String(v).replace(/[\u0000-\u001f]/g, ' ').trim();
    return s.length > (max || 400) ? s.slice(0, max || 400) : s;
  }
  function isHex(c) { return /^#[0-9a-fA-F]{6}$/.test(String(c || '')); }

  function normalize(p) {
    p = p || {};
    var out = {};
    FIELDS.forEach(function (k) {
      var max = /photo|logo/.test(k) ? 800000 : 400;
      out[k] = p[k] === undefined ? DEFAULT_PROFILE[k] : str(p[k], max);
    });
    out.whatsapp = out.whatsapp.replace(/\D/g, '');
    // Sin WhatsApp propio, el del teléfono: WhatsApp es el canal principal.
    if (!out.whatsapp && out.phone) out.whatsapp = out.phone.replace(/\D/g, '');
    out.font = out.font.replace(/[^\w \-]/g, '').slice(0, 60);
    out.leadForm = out.leadForm === 'off' ? 'off' : 'on';
    out.stats = out.stats === 'off' ? 'off' : 'on';
    ['walletApple', 'walletGoogle'].forEach(function (k) { if (out[k] && !/^https:\/\//i.test(out[k])) out[k] = ''; });
    var t = p.theme || {};
    out.theme = {};
    Object.keys(DEFAULT_PROFILE.theme).forEach(function (k) {
      out.theme[k] = isHex(t[k]) ? t[k] : DEFAULT_PROFILE.theme[k];
    });
    return out;
  }


  /* ── Idioma (v1.2): español por defecto, inglés completo ────────────── */
  var EN = {
   "Actual": "Reset",
   "Al escanear se abre directamente ": "Scanning opens ",
   "Al escanear se abre ": "Scanning opens ",
   " (pasa un instante por tu tarjeta para contarlo en el Informe).": " (it briefly passes through your card so the scan is counted in the Report).",
   "Al escanear se abre tu tarjeta digital con todos tus canales.": "Scanning opens the digital card with every contact channel.",
   "Apunta la cámara de cualquier teléfono para abrir instantáneamente la tarjeta virtual y canales de contacto.": "Point any phone camera here to instantly open the digital card and contact channels.",
   "Cambiar tema": "Toggle theme",
   "Canales Oficiales": "Official Channels",
   "Cerrar": "Close",
   "Chatear por WhatsApp": "Chat on WhatsApp",
   "Compartir tarjeta": "Share card",
   "Compartir": "Share",
   "Contacto descargado: ábrelo para guardarlo en tu agenda.": "Contact downloaded: open it to save it to your phone.",
   "Copiado": "Copied",
   "Copiar Enlace": "Copy Link",
   "Copiar": "Copy",
   "Correo": "Email",
   "Código QR Dinámico": "Dynamic QR Code",
   "Código QR Oficial": "Official QR Code",
   "Código QR": "QR Code",
   "Datos de contacto (vCard 3.0)": "Contact details (vCard 3.0)",
   "Descargar .vcf": "Download .vcf",
   "Descargar Contacto (vCard)": "Download Contact (vCard)",
   "Descargar PNG HD": "Download HD PNG",
   "Destino del QR": "QR destination",
   "Destino personalizado.": "Custom destination.",
   "Ecosistema de Tarjetas Digitales Inteligentes": "Smart Digital Card Ecosystem",
   "Enlace copiado": "Link copied",
   "Enlace de Destino del QR:": "QR Destination Link:",
   "Enlace de destino del QR": "QR destination link",
   "Enlace de la tarjeta": "Card link",
   "Enlace demasiado largo para un QR": "Link too long for a QR code",
   "Enviar Correo Directo": "Send an Email",
   "Envía tu tarjeta digital por el canal que prefieras.": "Send the digital card through your preferred channel.",
   "Escanea para compartir o abrir en otro celular": "Scan to share or open on another phone",
   "Escanear contacto": "Scan contact",
   "Generador Dinámico ": "Dynamic Generator ",
   "Guardar Contacto en el Teléfono": "Save Contact to Phone",
   "Haz clic para voltear la tarjeta": "Click to flip the card",
   "Hola, te comparto la tarjeta digital de ": "Hi, here is the digital card of ",
   "Imprimir Tarjeta": "Print Card",
   "Impulsado por ": "Powered by ",
   "Instagram Oficial": "Official Instagram",
   "Llamar por Teléfono": "Call by Phone",
   "Llamar": "Call",
   "No se pudo generar el PNG": "Could not create the PNG",
   "Oficial": "Official",
   "Perfil en LinkedIn": "LinkedIn Profile",
   "Perfil verificado": "Verified profile",
   "Principal": "Main",
   "Puedes personalizar el enlace a tu propio dominio si lo requieres. Solo se aceptan direcciones https:// públicas.": "You can point it to your own domain. Only public https:// addresses are accepted.",
   "QR descargado en alta resolución": "High-resolution QR downloaded",
   "Sitio Web Oficial": "Official Website",
   "Sitio web": "Website",
   "Tarjeta 3D": "3D Card",
   "Tarjeta de Contacto Ejecutiva": "Executive Contact Card",
   "Tarjeta digital · ": "Digital card · ",
   "Tarjeta digital": "Digital card",
   "Te comparto mi tarjeta de contacto digital.": "Here is my digital contact card.",
   "Ubicación en Google Maps": "Location on Google Maps",
   "Ver Datos vCard": "View vCard Data",
   "Ver QR": "View QR",
   "Ver código QR": "View QR code",
   "Vistas": "Views",
   "Voltear": "Flip",
   "Volver a la tarjeta digital": "Back to the digital card",
   ". Todos los derechos reservados.": ". All rights reserved.",
   " El QR sigue apuntando a ": " The QR still points to ",
   "Correo electrónico": "Email",
   "Ubicación": "Location",
   "Déjame tus datos": "Leave your details",
   "Te contacto yo. Tus datos solo llegan a ": "I will get back to you. Your details only reach ",
   "Nombre": "Name",
   "Empresa": "Company",
   "WhatsApp o teléfono": "WhatsApp or phone",
   "¿En qué te puedo ayudar?": "How can I help you?",
   "Enviar mis datos": "Send my details",
   "Enviar por WhatsApp": "Send via WhatsApp",
   "Enviando…": "Sending…",
   "Escribe tu nombre.": "Please enter your name.",
   "Deja un correo o un teléfono para responderte.": "Leave an email or a phone number so I can reply.",
   "Ese correo no parece válido.": "That email does not look valid.",
   "¡Gracias! Te contactaré pronto.": "Thank you! I will contact you soon.",
   "Tus datos llegaron. ": "Your details arrived. ",
   "Se abrió WhatsApp con tus datos: solo falta tocar Enviar.": "WhatsApp opened with your details: just tap Send.",
   "No se pudo enviar. Inténtalo otra vez o escríbeme por WhatsApp.": "Could not send. Try again or message me on WhatsApp.",
   "Demasiados envíos seguidos. Espera un minuto.": "Too many submissions in a row. Please wait a minute.",
   "Vista previa: el formulario envía en la tarjeta publicada.": "Preview: the form sends from the published card.",
   "Enviar otro": "Send another",
   "Contacto sin internet": "Offline contact",
   "El contacto va dentro del QR: se guarda en la agenda sin conexión.": "The contact lives inside the QR: it saves to the phone without internet.",
   "Idioma": "Language"
  };
  EN['Agregar a inicio'] = 'Add to home screen';
  EN['Tenla a dos toques: agrégala a la pantalla de inicio de tu teléfono.'] = 'Keep it two taps away: add it to your phone home screen.';
  EN['iPhone (Safari)'] = 'iPhone (Safari)';
  EN['Toca Compartir y luego «Agregar a inicio».'] = 'Tap Share, then “Add to Home Screen”.';
  EN['Android (Chrome)'] = 'Android (Chrome)';
  EN['Toca ⋮ y luego «Agregar a la pantalla principal».'] = 'Tap ⋮, then “Add to Home screen”.';
  EN['Agregar ahora'] = 'Add now';
  EN['Agregar a'] = 'Add to'; EN['Guardar en'] = 'Save to';
  EN['Grabar en tarjeta NFC'] = 'Write to NFC tag';
  EN['Acerca la etiqueta NFC a la parte trasera del teléfono…'] = 'Hold the NFC tag to the back of the phone…';
  EN['Listo: la etiqueta abre '] = 'Done: the tag opens '; EN['tu contacto'] = 'your contact'; EN['tu tarjeta'] = 'your card';
  EN['No se pudo grabar: '] = 'Could not write: ';
  [['Herramientas NFC', 'NFC tools'], ['Tu tarjeta NFC', 'Your NFC card'], ['Qué grabar', 'What to write'],
   ['Graba tu tarjeta en una tarjeta o llavero NFC: al acercar un teléfono, se abre al instante. El QR sigue de respaldo.', 'Write your card to an NFC card or key fob: tap a phone and it opens instantly. The QR stays as a backup.'],
   ['Mi página de perfil', 'My profile page'], ['Abre tu tarjeta con todos tus canales. Recomendado.', 'Opens your card with every channel. Recommended.'],
   ['Mi contacto (sin internet)', 'My contact (offline)'], ['Guarda tu contacto directo en la agenda, aunque no haya señal.', 'Saves your contact straight to the phone, even without signal.'],
   ['WhatsApp directo', 'Direct WhatsApp'], ['Abre un chat contigo con el mensaje inicial.', 'Opens a chat with you and the first message.'],
   ['cabe en una etiqueta ', 'fits on an '], [' o mayor', ' tag or larger'], [' o NTAG216', ' or NTAG216 tag'],
   ['demasiado grande para una etiqueta NTAG; usa «Mi página de perfil»', 'too large for an NTAG tag; use “My profile page”'],
   ['Grabar', 'Write'], ['Verificar', 'Verify'], ['Borrar', 'Erase'], ['Bloquear', 'Lock'], ['Copiar contenido', 'Copy content'], ['Contenido copiado', 'Content copied'],
   ['Grabada: ', 'Written: '], ['No se pudo: ', 'Could not: '], ['no se detectó ninguna etiqueta en 20 segundos', 'no tag detected in 20 seconds'],
   ['La etiqueta está vacía.', 'The tag is empty.'], ['Verificada: la etiqueta abre ', 'Verified: the tag opens '], ['La etiqueta tiene otro contenido: ', 'The tag holds something else: '],
   ['No se pudo leer la etiqueta. Inténtalo otra vez.', 'Could not read the tag. Try again.'], ['Acerca la etiqueta para leerla…', 'Hold the tag to read it…'],
   ['Etiqueta borrada.', 'Tag erased.'], ['Este Chrome no permite bloquear etiquetas. Actualízalo o usa NFC Tools.', 'This Chrome cannot lock tags. Update it or use NFC Tools.'],
   ['Tocar otra vez: es permanente', 'Tap again: it is permanent'], ['Bloquear impide volver a grabar la etiqueta, para siempre. Verifícala antes.', 'Locking stops the tag from ever being rewritten. Verify it first.'],
   ['Etiqueta bloqueada: ya nadie puede regrabarla.', 'Tag locked: nobody can rewrite it.'], ['Este teléfono puede grabar etiquetas NFC.', 'This phone can write NFC tags.'],
   ['En iPhone, Safari no puede grabar NFC. Usa la app gratuita NFC Tools:', 'On iPhone, Safari cannot write NFC. Use the free NFC Tools app:'],
   ['Toca «Copiar contenido» (abajo).', 'Tap “Copy content” (below).'], ['En NFC Tools: Escribir → Añadir un registro → URL/URI (o Contacto) → pega.', 'In NFC Tools: Write → Add a record → URL/URI (or Contact) → paste.'],
   ['Toca Escribir y acerca la etiqueta a la parte superior del iPhone.', 'Tap Write and hold the tag to the top of the iPhone.'],
   ['Abre esta página en Chrome para grabar desde aquí.', 'Open this page in Chrome to write from here.'],
   ['Para grabar, abre esta página en un teléfono Android con Chrome. Escanea:', 'To write, open this page on an Android phone with Chrome. Scan:'],
   ['Etiquetas recomendadas: NTAG215 o NTAG216 (tarjeta PVC, llavero o sticker). Las tarjetas metálicas necesitan antena «on-metal».', 'Recommended tags: NTAG215 or NTAG216 (PVC card, key fob or sticker). Metal cards need an on-metal antenna.']
  ].forEach(function (x) { EN[x[0]] = x[1]; });
  [['Fondo de pantalla con tu QR', 'Lock screen wallpaper with your QR'], ['Fondo listo: ponlo como pantalla de bloqueo desde la galería.', 'Wallpaper ready: set it as your lock screen from your photos.'],
   ['Sticker en la carcasa', 'Sticker on your phone case'],
   ['Pega un sticker NTAG213/215 por fuera de la funda, en la parte de abajo: la antena NFC del teléfono suele estar al centro, así tu teléfono no lo lee a cada rato y quien acerque el suyo (Android o iPhone) abre tu tarjeta sin instalar nada.', 'Stick an NTAG213/215 sticker on the outside of your case, near the bottom: the phone NFC antenna is usually in the middle, so your own phone will not keep reading it, and anyone who taps theirs (Android or iPhone) opens your card without installing anything.'],
   ['App KIMOS vCard para Android', 'KIMOS vCard app for Android'],
   ['Comparte acercando tu teléfono al de la otra persona, graba etiquetas, y pon tu QR en un widget o en la pantalla de bloqueo. Reemplaza a NFC Tools y a los emuladores de etiquetas.', 'Share by tapping your phone to theirs, write tags, and put your QR on a widget or the lock screen. Replaces NFC Tools and tag emulators.'],
   ['Descargar la app (APK)', 'Download the app (APK)'], ['Configurar la app con esta tarjeta', 'Set up the app with this card']
  ].forEach(function (x) { EN[x[0]] = x[1]; });
  [['Tu tarjeta en tu teléfono', 'Your card on your phone'], ['Esta es la tarjeta de ', 'This is the card of '],
   ['. Instala la app y vincúlala: quedará identificada como tú, y tus toques NFC y tus prospectos te llegarán a ti.', '. Install the app and link it: it will be identified as you, and your NFC taps and leads will reach you.'],
   ['En iPhone no hay app: agrega esta tarjeta a tu inicio (Compartir → Agregar a inicio) y pon tu QR como fondo de pantalla (Código QR).', 'There is no iPhone app: add this card to your home screen (Share → Add to Home Screen) and set your QR as wallpaper (QR Code).'],
   ['Instala la app KIMOS vCard', 'Install the KIMOS vCard app'], ['Descarga el APK y ábrelo. Si Android lo pide, permite instalar apps de este navegador.', 'Download the APK and open it. If Android asks, allow installing apps from this browser.'],
   ['Vincúlala con tu tarjeta', 'Link it to your card'], ['Abre la app ya identificada como tú.', 'Opens the app already identified as you.'],
   ['Abre esta página en tu Android y toca el botón.', 'Open this page on your Android and tap the button.'], ['Abrir y vincular en la app', 'Open and link in the app'],
   ['Enlace de tu tarjeta', 'Your card link'], ['¿Ya tienes la app? En Perfil → Vincular con KIMOS, pega este enlace.', 'Already have the app? Paste this link in Profile → Link with KIMOS.']
  ].forEach(function (x) { EN[x[0]] = x[1]; });
  function tr(lang, s) { return lang === 'en' && EN[s] ? EN[s] : s; }
  function pickLang(opts) {
    if (opts && (opts.lang === 'es' || opts.lang === 'en')) return opts.lang;
    try { var st = localStorage.getItem('kvc-lang'); if (st === 'es' || st === 'en') return st; } catch (e) { /* sin storage */ }
    var nav = (typeof navigator !== 'undefined' && (navigator.language || '')) || '';
    return /^en/i.test(nav) ? 'en' : 'es';
  }
  /* Perfil visto en un idioma: los campos *En reemplazan a los españoles. */
  function localize(p, lang) {
    if (lang !== 'en') return p;
    var o = {}; Object.keys(p).forEach(function (k) { o[k] = p[k]; });
    ['title', 'tagline', 'whatsappMsg', 'motto'].forEach(function (k) { if (p[k + 'En']) o[k] = p[k + 'En']; });
    return o;
  }

  /* ── Equipo (v2.0) ──
     Una instancia puede publicar la tarjeta de cada persona del equipo. Lo
     personal es de cada uno; marca, empresa, web, dirección e Instagram de la
     empresa se comparten con la tarjeta principal. */
  var PERSONAL_KEYS = ['name', 'firstName', 'lastName', 'title', 'titleEn', 'tagline', 'taglineEn', 'phone', 'whatsapp',
    'whatsappMsg', 'whatsappMsgEn', 'email', 'linkedin', 'photo', 'cardId', 'walletApple', 'walletGoogle'];
  function teamMerge(main, personal) {
    var o = {};
    var m = normalize(main);
    Object.keys(m).forEach(function (k) { o[k] = m[k]; });
    PERSONAL_KEYS.forEach(function (k) { o[k] = ''; });
    Object.keys(personal || {}).forEach(function (k) { if (PERSONAL_KEYS.indexOf(k) >= 0 && personal[k] != null) o[k] = personal[k]; });
    if (!o.whatsappMsg && o.name) o.whatsappMsg = 'Hola ' + o.name.split(' ')[0] + ', te contacto desde tu tarjeta digital ' + (o.company || '') + '.';
    if (!o.whatsappMsgEn && o.name) o.whatsappMsgEn = 'Hi ' + o.name.split(' ')[0] + ", I'm reaching out from your " + (o.company || '') + ' digital card.';
    return normalize(o);
  }

  /* ── Wallet (v2.0): contenido del pase, sin firmar ──
     Apple: pase «generic» (no es de pago ni de fidelización). Google: «Generic
     pass». Ambos guardan SOLO la tarjeta de contacto: nombre, cargo, empresa,
     contacto y el QR que abre la tarjeta digital. La firma la hace
     tools/wallet.mjs con los certificados del emisor, fuera del navegador. */
  function hexToRgb(hx) { var n = parseInt(String(hx).slice(1), 16); return 'rgb(' + ((n >> 16) & 255) + ', ' + ((n >> 8) & 255) + ', ' + (n & 255) + ')'; }
  function walletApplePass(p, o) {
    o = o || {};
    var L = links(p);
    var back = [];
    if (L.whatsapp) back.push({ key: 'whatsapp', label: 'WhatsApp', value: p.phone || ('+' + p.whatsapp), attributedValue: '<a href="' + L.whatsapp.split('?')[0] + '">' + (p.phone || ('+' + p.whatsapp)) + '</a>' });
    if (p.email) back.push({ key: 'email', label: 'Correo', value: p.email });
    if (L.website) back.push({ key: 'web', label: 'Sitio web', value: L.website });
    if (L.linkedin) back.push({ key: 'linkedin', label: 'LinkedIn', value: L.linkedin });
    if (L.instagram) back.push({ key: 'instagram', label: 'Instagram', value: L.instagram });
    if (p.address) back.push({ key: 'address', label: 'Dirección', value: p.address });
    if (o.cardUrl) back.push({ key: 'card', label: 'Tarjeta digital', value: o.cardUrl });
    return {
      formatVersion: 1,
      passTypeIdentifier: o.passTypeIdentifier || 'pass.com.example.vcard',
      teamIdentifier: o.teamIdentifier || 'TEAMID0000',
      serialNumber: o.serialNumber || ('vcard-' + slug(p.name).toLowerCase()),
      organizationName: p.company || p.name,
      description: 'Tarjeta de contacto de ' + p.name,
      logoText: p.company || '',
      foregroundColor: 'rgb(255, 255, 255)',
      labelColor: 'rgb(220, 235, 255)',
      backgroundColor: hexToRgb(p.theme.primary),
      sharingProhibited: false,
      barcodes: o.cardUrl ? [{ format: 'PKBarcodeFormatQR', message: o.cardUrl, messageEncoding: 'iso-8859-1', altText: 'Escanea mi tarjeta' }] : [],
      generic: {
        primaryFields: [{ key: 'name', label: p.company || '', value: p.name }],
        secondaryFields: [{ key: 'title', label: 'Cargo', value: p.title || '' }].concat(p.phone ? [{ key: 'phone', label: 'Teléfono', value: p.phone }] : []),
        auxiliaryFields: p.email ? [{ key: 'emailf', label: 'Correo', value: p.email }] : [],
        backFields: back
      }
    };
  }
  function walletGoogleObject(p, o) {
    o = o || {};
    var L = links(p);
    var issuer = o.issuerId || '3388000000000000000';
    var suffix = (o.suffix || slug(p.name).toLowerCase()).replace(/[^\w.-]/g, '_');
    var cls = issuer + '.' + (o.classSuffix || 'tarjeta_contacto');
    var linksMod = [];
    if (L.whatsapp) linksMod.push({ uri: L.whatsapp.split('?')[0], description: 'WhatsApp ' + (p.phone || ''), id: 'wa' });
    if (p.email) linksMod.push({ uri: 'mailto:' + p.email, description: p.email, id: 'mail' });
    if (L.website) linksMod.push({ uri: L.website, description: prettyUrl(p.website), id: 'web' });
    if (L.linkedin) linksMod.push({ uri: L.linkedin, description: 'LinkedIn', id: 'li' });
    if (L.instagram) linksMod.push({ uri: L.instagram, description: igHandle(p.instagram), id: 'ig' });
    if (o.cardUrl) linksMod.push({ uri: o.cardUrl, description: 'Tarjeta digital', id: 'card' });
    var obj = {
      id: issuer + '.' + suffix,
      classId: cls,
      state: 'ACTIVE',
      cardTitle: { defaultValue: { language: 'es', value: p.company || p.name } },
      header: { defaultValue: { language: 'es', value: p.name } },
      subheader: { defaultValue: { language: 'es', value: p.title || '' } },
      hexBackgroundColor: p.theme.primary,
      textModulesData: [].concat(p.phone ? [{ id: 'phone', header: 'Teléfono', body: p.phone }] : [], p.email ? [{ id: 'email', header: 'Correo', body: p.email }] : []),
      linksModuleData: { uris: linksMod }
    };
    if (o.logoUrl) obj.logo = { sourceUri: { uri: o.logoUrl }, contentDescription: { defaultValue: { language: 'es', value: p.company || '' } } };
    if (o.heroUrl) obj.heroImage = { sourceUri: { uri: o.heroUrl } };
    if (o.cardUrl) obj.barcode = { type: 'QR_CODE', value: o.cardUrl, alternateText: 'Escanea mi tarjeta' };
    return { genericClasses: [{ id: cls }], genericObjects: [obj] };
  }

  /* ── Enlaces de cada canal ──────────────────────────────────────────── */
  function withProto(u) {
    u = str(u);
    if (!u) return '';
    if (/^(https?:|mailto:|tel:)/i.test(u)) return u;
    return 'https://' + u.replace(/^\/+/, '');
  }
  function prettyUrl(u) {
    return str(u).replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/$/, '');
  }
  function igHandle(u) {
    var s = str(u);
    var m = s.match(/instagram\.com\/([^/?#]+)/i);
    if (m) return '@' + m[1];
    return s ? (s.charAt(0) === '@' ? s : '@' + s) : '';
  }
  function igUrl(u) {
    var s = str(u);
    if (!s) return '';
    if (/instagram\.com/i.test(s)) return withProto(s);
    return 'https://www.instagram.com/' + s.replace(/^@/, '') + '/';
  }
  function liLabel(u) {
    var s = str(u);
    var m = s.match(/linkedin\.com\/(in\/[^?#]+)/i);
    var label = m ? m[1].replace(/\/$/, '') : prettyUrl(s);
    try { label = decodeURIComponent(label); } catch (e) { /* tal cual */ }
    return label;
  }

  function links(p, lang) {
    var L = {};
    if (p.whatsapp) {
      L.whatsapp = 'https://wa.me/' + p.whatsapp + (p.whatsappMsg ? '?text=' + encodeURIComponent(p.whatsappMsg) : '');
    }
    var tel = (p.phone || '').replace(/[^\d+]/g, '');
    if (tel) L.phone = 'tel:' + tel;
    if (p.email) L.email = 'mailto:' + p.email + '?subject=' + encodeURIComponent((lang === 'en' ? 'Contact from your digital card ' : 'Contacto desde tu tarjeta digital ') + (p.company || ''));
    if (p.website) L.website = withProto(p.website);
    if (p.linkedin) L.linkedin = withProto(p.linkedin);
    if (p.instagram) L.instagram = igUrl(p.instagram);
    if (p.address) L.maps = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(p.address);
    return L;
  }

  /* Lista ordenada de canales (WhatsApp primero: es el canal principal). */
  function channels(p, lang) {
    var L = links(p, lang);
    var _ = function (s) { return tr(lang, s); };
    var out = [];
    if (L.whatsapp) out.push({ key: 'whatsapp', icon: 'whatsapp', label: 'WhatsApp', sub: p.phone || ('+' + p.whatsapp), href: L.whatsapp });
    if (L.email) out.push({ key: 'email', icon: 'mail', label: _('Correo electrónico'), sub: p.email, href: L.email });
    if (L.linkedin) out.push({ key: 'linkedin', icon: 'linkedin', label: 'LinkedIn', sub: liLabel(p.linkedin), href: L.linkedin });
    if (L.website) out.push({ key: 'website', icon: 'globe', label: _('Sitio web'), sub: prettyUrl(p.website), href: L.website });
    if (L.instagram) out.push({ key: 'instagram', icon: 'instagram', label: 'Instagram', sub: igHandle(p.instagram), href: L.instagram });
    if (L.phone) out.push({ key: 'phone', icon: 'phone', label: _('Llamar'), sub: p.phone, href: L.phone });
    if (L.maps) out.push({ key: 'maps', icon: 'map-pin', label: _('Ubicación'), sub: p.address, href: L.maps });
    return out;
  }

  /* ── vCard 3.0 (RFC 2426) ───────────────────────────────────────────── */
  function esc(v) { return String(v || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1'); }
  function fold(line) {
    // Plegado a 75 octetos aprox. (seguro para base64 de la foto).
    if (line.length <= 75) return line;
    var out = line.slice(0, 75);
    for (var i = 75; i < line.length; i += 74) out += '\r\n ' + line.slice(i, i + 74);
    return out;
  }
  function vcard(p, photoB64) {
    var L = links(p);
    var first = p.firstName || p.name.split(' ')[0] || '';
    var last = p.lastName || p.name.split(' ').slice(1).join(' ');
    var lines = [
      'BEGIN:VCARD', 'VERSION:3.0',
      'N:' + esc(last) + ';' + esc(first) + ';;;',
      'FN:' + esc(p.name)
    ];
    if (p.company) lines.push('ORG:' + esc(p.company));
    if (p.title) lines.push('TITLE:' + esc(p.title));
    if (p.phone) lines.push('TEL;TYPE=CELL,VOICE,PREF:' + p.phone.replace(/[^\d+]/g, ''));
    if (p.email) lines.push('EMAIL;TYPE=INTERNET,WORK,PREF:' + p.email);
    if (L.website) lines.push('URL;TYPE=WORK:' + L.website);
    if (L.linkedin) lines.push('X-SOCIALPROFILE;TYPE=linkedin:' + L.linkedin);
    if (L.instagram) lines.push('X-SOCIALPROFILE;TYPE=instagram:' + L.instagram);
    if (L.whatsapp) lines.push('X-SOCIALPROFILE;TYPE=whatsapp:https://wa.me/' + p.whatsapp);
    if (p.address) lines.push('ADR;TYPE=WORK:;;' + esc(p.address) + ';' + esc(p.city) + ';' + esc(p.region) + ';;' + esc(p.country));
    if (p.tagline) lines.push('NOTE:' + esc(p.tagline));
    if (photoB64) lines.push('PHOTO;ENCODING=b;TYPE=JPEG:' + photoB64);
    lines.push('END:VCARD');
    return lines.map(fold).join('\r\n') + '\r\n';
  }

  /* vCard compacto para un QR que funciona sin internet: sin foto, sin nota
     y sin perfiles sociales, para que el código siga siendo legible. */
  function vcardLite(p) {
    var L = links(p);
    var first = p.firstName || p.name.split(' ')[0] || '';
    var last = p.lastName || p.name.split(' ').slice(1).join(' ');
    var lines = ['BEGIN:VCARD', 'VERSION:3.0', 'N:' + esc(last) + ';' + esc(first) + ';;;', 'FN:' + esc(p.name)];
    if (p.company) lines.push('ORG:' + esc(p.company));
    if (p.title) lines.push('TITLE:' + esc(p.title));
    if (p.phone) lines.push('TEL;TYPE=CELL:' + p.phone.replace(/[^\d+]/g, ''));
    if (p.email) lines.push('EMAIL:' + p.email);
    if (L.website) lines.push('URL:' + L.website);
    lines.push('END:VCARD');
    return lines.join('\n');
  }

  /* ── QR ─────────────────────────────────────────────────────────────── */
  function qrMatrix(text, ec) {
    var q = qrcode(0, ec || 'Q');
    q.addData(text, 'Byte');
    q.make();
    var n = q.getModuleCount();
    var m = [];
    for (var r = 0; r < n; r++) { var row = []; for (var c = 0; c < n; c++) row.push(q.isDark(r, c)); m.push(row); }
    return m;
  }

  /* Un QR solo vale si abre algo REAL en otro teléfono: https público.
     Se rechazan blob:, file:, data:, localhost y redes locales, que en la
     pantalla de quien lo genera funcionan y en la cámara de otro no. */
  /* ── Origen (v2.4) ──
     Cada QR y cada enlace lleva ?src= con el lugar donde se mostró (qr, pdf,
     lock, link, nfc, app-nfc, app-qr): el Informe atribuye a cada origen
     sus aperturas, toques y prospectos. */
  function stripTrack(u) {
    return String(u || '').replace(/([?&])(src|go|app|nfc)=[^&#]*&?/g, '$1').replace(/[?&]$/, '').replace(/\?&/, '?');
  }
  function withSrc(u, src) {
    if (!/^https?:\/\//i.test(u || '') || !src) return u;
    var c = stripTrack(u);
    return c + (c.indexOf('?') >= 0 ? '&' : '?') + 'src=' + encodeURIComponent(src);
  }

  function checkQrUrl(u) {
    var s = str(u, 2000);
    if (!s) return { ok: false, reason: 'Falta el enlace de destino.' };
    var url;
    try { url = new URL(s); } catch (e) { return { ok: false, reason: 'No es un enlace válido (debe empezar por https://).' }; }
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return { ok: false, reason: 'Un enlace ' + url.protocol + ' solo existe en este equipo: usa una dirección https:// pública.' };
    var host = url.hostname;
    if (!host || /^(localhost|127\.|0\.0\.0\.0|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host) || /\.local$/.test(host)) {
      return { ok: false, reason: 'Ese enlace es local (' + host + '): otro teléfono no puede abrirlo.' };
    }
    if (host.indexOf('.') < 0) return { ok: false, reason: 'Al dominio le falta la extensión (.com, .ai…).' };
    if (url.protocol === 'http:') return { ok: true, url: url.href, warn: 'Funciona, pero conviene https:// (los teléfonos avisan «sitio no seguro»).' };
    return { ok: true, url: url.href };
  }

  /* SVG del QR: módulos en un solo <path>, ojos redondeados y hueco central
     para el isotipo (nivel Q = 25 % de corrección: el logo tapa < 8 %). */
  function qrSvg(text, opt) {
    opt = opt || {};
    var m = qrMatrix(text, opt.ec || 'Q');
    var n = m.length, quiet = 2, size = n + quiet * 2;
    var hole = opt.logo ? Math.floor(n * 0.24) | 1 : 0;
    var h0 = Math.floor((n - hole) / 2), h1 = h0 + hole;
    function inEye(r, c) {
      return (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);
    }
    var d = '';
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) {
        if (!m[r][c] || inEye(r, c)) continue;
        if (hole && r >= h0 && r < h1 && c >= h0 && c < h1) continue;
        d += 'M' + (c + quiet) + ' ' + (r + quiet) + 'h1v1h-1z';
      }
    }
    var svg = document.createElementNS(SVGNS, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + size + ' ' + size);
    svg.setAttribute('shape-rendering', 'crispEdges');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Código QR: ' + text);
    var bg = document.createElementNS(SVGNS, 'rect');
    bg.setAttribute('width', size); bg.setAttribute('height', size); bg.setAttribute('fill', opt.light || '#FFFFFF');
    svg.appendChild(bg);
    var path = document.createElementNS(SVGNS, 'path');
    path.setAttribute('d', d); path.setAttribute('fill', opt.dark || '#0C364F');
    svg.appendChild(path);
    [[0, 0], [0, n - 7], [n - 7, 0]].forEach(function (pos) {
      var y = pos[0] + quiet, x = pos[1] + quiet;
      var o = document.createElementNS(SVGNS, 'rect');
      o.setAttribute('x', x + 0.5); o.setAttribute('y', y + 0.5); o.setAttribute('width', 6); o.setAttribute('height', 6);
      o.setAttribute('rx', 1.6); o.setAttribute('fill', 'none'); o.setAttribute('stroke', opt.eye || opt.dark || '#0C364F');
      o.setAttribute('stroke-width', 1);
      svg.appendChild(o);
      var i = document.createElementNS(SVGNS, 'rect');
      i.setAttribute('x', x + 2); i.setAttribute('y', y + 2); i.setAttribute('width', 3); i.setAttribute('height', 3);
      i.setAttribute('rx', 0.8); i.setAttribute('fill', opt.eye || opt.dark || '#0C364F');
      svg.appendChild(i);
    });
    if (hole && opt.logo) {
      var pad = document.createElementNS(SVGNS, 'rect');
      pad.setAttribute('x', h0 + quiet + 0.3); pad.setAttribute('y', h0 + quiet + 0.3);
      pad.setAttribute('width', hole - 0.6); pad.setAttribute('height', hole - 0.6);
      pad.setAttribute('rx', hole * 0.22); pad.setAttribute('fill', opt.light || '#FFFFFF');
      svg.appendChild(pad);
      var img = document.createElementNS(SVGNS, 'image');
      var inset = hole * 0.16;
      img.setAttribute('x', h0 + quiet + inset); img.setAttribute('y', h0 + quiet + inset);
      img.setAttribute('width', hole - inset * 2); img.setAttribute('height', hole - inset * 2);
      img.setAttribute('href', opt.logo);
      img.setAttribute('preserveAspectRatio', 'xMidYMid meet');
      svg.appendChild(img);
    }
    return svg;
  }

  /* ── DOM helpers ────────────────────────────────────────────────────── */
  function h(tag, attrs) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'text') el.textContent = v;
      else if (k === 'on') Object.keys(v).forEach(function (ev) { el.addEventListener(ev, v[ev]); });
      else if (k === 'style') el.setAttribute('style', v);
      else el.setAttribute(k, v === true ? '' : v);
    });
    for (var i = 2; i < arguments.length; i++) {
      var ch = arguments[i];
      if (ch === null || ch === undefined || ch === false) continue;
      if (Array.isArray(ch)) ch.forEach(function (c) { if (c) el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
      else el.appendChild(typeof ch === 'string' ? document.createTextNode(ch) : ch);
    }
    return el;
  }
  function icon(name, cls) {
    var spec = ICONS[name];
    var svg = document.createElementNS(SVGNS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', 'kvc-i' + (cls ? ' ' + cls : ''));
    if (!spec) return svg;
    if (spec.fill) svg.setAttribute('fill', 'currentColor');
    else {
      svg.setAttribute('fill', 'none'); svg.setAttribute('stroke', 'currentColor');
      svg.setAttribute('stroke-width', '2'); svg.setAttribute('stroke-linecap', 'round'); svg.setAttribute('stroke-linejoin', 'round');
    }
    spec.els.forEach(function (e) {
      var node = document.createElementNS(SVGNS, e[0]);
      Object.keys(e[1]).forEach(function (k) { node.setAttribute(k, e[1][k]); });
      svg.appendChild(node);
    });
    return svg;
  }

  function resolveImg(src, resolver) {
    if (!src) return '';
    if (src.indexOf('asset:') === 0) return resolver ? resolver(src.slice(6)) : src.slice(6);
    return src;
  }

  function download(name, blob) {
    var url = URL.createObjectURL(blob);
    var a = h('a', { href: url, download: name, style: 'display:none' });
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1500);
  }

  function imgToB64(url) {
    if (!url) return Promise.resolve('');
    if (url.indexOf('data:') === 0) {
      return Promise.resolve(/^data:image\/jpe?g/.test(url) ? url.split(',')[1] : '').then(function (b) {
        return b || rasterB64(url);
      });
    }
    return rasterB64(url);
  }
  // Re-codifica a JPEG 320 px (lo que aceptan iOS y Android en PHOTO).
  function rasterB64(url) {
    return new Promise(function (resolve) {
      var img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = function () {
        try {
          var s = 320, c = document.createElement('canvas'); c.width = s; c.height = s;
          var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, s, s);
          var r = Math.max(s / img.naturalWidth, s / img.naturalHeight);
          var w = img.naturalWidth * r, hh = img.naturalHeight * r;
          g.drawImage(img, (s - w) / 2, (s - hh) / 2, w, hh);
          resolve(c.toDataURL('image/jpeg', 0.85).split(',')[1]);
        } catch (e) { resolve(''); }
      };
      img.onerror = function () { resolve(''); };
      img.src = url;
    });
  }

  function slug(s) {
    return String(s || 'contacto').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '');
  }

  function saveVcf(p, resolver) {
    return imgToB64(resolveImg(p.photo, resolver)).then(function (b64) {
      var text = vcard(p, b64);
      download(slug(p.name) + '.vcf', new Blob([text], { type: 'text/vcard;charset=utf-8' }));
      return text;
    });
  }

  /* QR a PNG (para imprimir o fondo de pantalla). */
  function qrPng(text, opt) {
    opt = opt || {};
    var svg = qrSvg(text, opt);
    var px = opt.px || 1200;
    var xml = new XMLSerializer().serializeToString(svg);
    return new Promise(function (resolve, reject) {
      // El isotipo va como data: para que el canvas no quede «tainted».
      var img = new Image();
      img.onload = function () {
        var c = document.createElement('canvas'); c.width = px; c.height = px;
        var g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(img, 0, 0, px, px);
        c.toBlob(function (b) { b ? resolve(b) : reject(new Error('PNG')); }, 'image/png');
      };
      img.onerror = function () { reject(new Error('No se pudo rasterizar el QR')); };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);
    });
  }

  /* ── La tarjeta: Hub · Tarjeta 3D · Código QR ─────────────────────────── */
  /*
   * mount(root, profile, opts) pinta la interfaz completa dentro de `root`.
   * opts.qrUrl     destino del QR (si falta: profile.publicUrl o location.href)
   * opts.resolve   (nombre) → URL, para las imágenes 'asset:…'
   * opts.preview   true dentro de la app de KIMOS (sin imprimir ni compartir nativo)
   * opts.view      vista inicial: 'hub' (por defecto) | 'card' | 'qr'
   * opts.storage   false para no recordar el tema en localStorage
   */
  var HUB_TITLES = {
    whatsapp: 'Chatear por WhatsApp', email: 'Enviar Correo Directo', linkedin: 'Perfil en LinkedIn',
    website: 'Sitio Web Oficial', instagram: 'Instagram Oficial', phone: 'Llamar por Teléfono', maps: 'Ubicación en Google Maps'
  };

  /*
   * opts.lang          'es' | 'en' (si falta: el guardado, o el idioma del teléfono)
   * opts.leadEndpoint  URL del gateway public.submit para «Déjame tus datos».
   *                    Sin ella, el formulario abre WhatsApp con los datos escritos.
   */
  function mount(root, profile, opts) {
    var ctl = {};
    var cur = null;
    function run(o) {
      if (cur) cur.destroy();
      cur = mountOnce(root, profile, o, function (lang, view, extra) {
        run(Object.assign({}, o, { lang: lang, view: view }, extra || {}));
      });
      ctl.qrUrl = cur.qrUrl; ctl.profile = cur.profile; ctl.setView = cur.setView; ctl.lang = cur.lang;
    }
    run(opts || {});
    ctl.destroy = function () { if (cur) cur.destroy(); };
    return ctl;
  }

  function mountOnce(root, profile, opts, relaunch) {
    opts = opts || {};
    var lang = pickLang(opts);
    var _ = function (s) { return tr(lang, s); };
    var p = localize(normalize(profile), lang);
    var R = function (s) { return resolveImg(s, opts.resolve); };
    var here = typeof location !== 'undefined' ? location.href.split('#')[0] : '';
    var baseQr = [opts.qrUrl, p.publicUrl, here, links(p).website].filter(function (u) { return u && checkQrUrl(u).ok; })[0] || 'https://figit.ai';
    // ¿El QR abre la tarjeta? (Si cae al sitio web, no se marca el origen.)
    var isCard = baseQr !== links(p).website && baseQr !== 'https://figit.ai';
    baseQr = stripTrack(baseQr);
    var tagged = function (src) { return isCard ? withSrc(baseQr, src) : baseQr; };
    var qrCard = tagged(opts.qrSrc || 'qr');
    var linkUrl = tagged('link');
    var qrUrl = qrCard;
    var ch = channels(p, lang);
    var L = links(p, lang);
    var dark = false;
    try { dark = opts.storage !== false && localStorage.getItem('kvc-theme') === 'dark'; } catch (e) { /* sin storage */ }
    // Herramientas NFC (v2.1): visibles para el dueño con ?nfc=1 (o opts.nfcTools).
    var qs = (function () { try { return new URLSearchParams(typeof location !== 'undefined' ? location.search : ''); } catch (e) { return { get: function () { return null; } }; } })();
    var nfcOn = !!opts.nfcTools || qs.get('nfc') === '1';
    var canNfc = typeof window !== 'undefined' && 'NDEFReader' in window && !opts.preview;
    // Origen de la visita: ?src=nfc lo graban las etiquetas NFC; sirve para Medición.
    var srcTag = String(opts.src || qs.get('src') || '').replace(/[^\w-]/g, '').slice(0, 20);
    var goKey = ['whatsapp', 'website', 'instagram', 'linkedin', 'email', 'phone', 'maps'].indexOf(qs.get('go') || '') >= 0 ? qs.get('go') : '';
    var view = ['card', 'qr', 'nfc'].indexOf(opts.view) >= 0 ? opts.view : (nfcOn ? 'nfc' : 'hub');
    var cleanups = [];

    /* Avisos */
    var toastEl = h('div', { class: 'kvc-toast', role: 'status', 'aria-live': 'polite' });
    var toastT = null;
    function toast(t) {
      toastEl.textContent = t; toastEl.classList.add('kvc-on');
      clearTimeout(toastT); toastT = setTimeout(function () { toastEl.classList.remove('kvc-on'); }, 2600);
    }
    function a(href, cls, attrs, children) {
      var o = { href: href, class: cls, target: /^https?:/.test(href) ? '_blank' : null, rel: 'noopener noreferrer' };
      Object.keys(attrs || {}).forEach(function (k) { o[k] = attrs[k]; });
      return h('a', o, children);
    }
    function copy(text, ok) {
      var done = function () { toast(ok || _('Copiado')); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () { toast(text); });
      else toast(text);
    }

    /* Acciones */
    function onSave() {
      track('save');
      saveVcf(p, opts.resolve).then(function () { toast(_('Contacto descargado: ábrelo para guardarlo en tu agenda.')); });
    }
    function logoData() {
      var src = R(p.logoMark);
      if (!src || src.indexOf('data:') === 0) return Promise.resolve(src);
      return fetch(src).then(function (r) { return r.blob(); }).then(function (b) {
        return new Promise(function (res) { var fr = new FileReader(); fr.onload = function () { res(fr.result); }; fr.readAsDataURL(b); });
      }).catch(function () { return ''; });
    }
    function lockPng(device) {
      track('qr');
      lockscreenImage(profile, { device: device, qrUrl: tagged('lock'), resolve: opts.resolve, lang: lang })
        .then(function (b) { download('Fondo_QR_' + device + '_' + slug(p.name) + '.png', b); toast(_('Fondo listo: ponlo como pantalla de bloqueo desde la galería.')); })
        .catch(function () { toast(_('No se pudo generar el PNG')); });
    }
    function onQrPng() {
      track('qr');
      logoData().then(function (logo) { return qrPng(qrUrl, { dark: p.theme.ink, logo: logo, px: 1400 }); })
        .then(function (b) { download('QR_' + slug(p.name) + '.png', b); toast(_('QR descargado en alta resolución')); })
        .catch(function () { toast(_('No se pudo generar el PNG')); });
    }
    function onShare() {
      track('share');
      var data = { title: p.name + ' · ' + p.company, text: _('Te comparto mi tarjeta de contacto digital.'), url: linkUrl };
      if (navigator.share && !opts.preview) { navigator.share(data).catch(function () { }); return; }
      openModal(shareModal());
    }

    /* Modales */
    var modalHost = h('div', { class: 'kvc-modal-host' });
    function openModal(content) {
      var close = function () { modalHost.replaceChildren(); };
      var box = h('div', { class: 'kvc-modal', role: 'dialog', 'aria-modal': 'true' },
        h('button', { type: 'button', class: 'kvc-modal-x', 'aria-label': _('Cerrar'), on: { click: close } }, '×'),
        content);
      var back = h('div', { class: 'kvc-backdrop', on: { click: function (e) { if (e.target === back) close(); } } }, box);
      modalHost.replaceChildren(back);
    }
    function shareModal() {
      var msg = _('Hola, te comparto la tarjeta digital de ') + p.name + ' (' + p.title + ', ' + p.company + '): ' + linkUrl;
      var opt = function (href, icn, cls, label) {
        return a(href, 'kvc-share-opt ' + cls, null, [h('span', { class: 'kvc-share-ic' }, icon(icn)), h('span', { text: label })]);
      };
      return h('div', null,
        h('h3', { class: 'kvc-modal-t', text: _('Compartir tarjeta') }),
        h('p', { class: 'kvc-modal-s', text: _('Envía tu tarjeta digital por el canal que prefieras.') }),
        h('div', { class: 'kvc-share-grid' },
          opt('https://wa.me/?text=' + encodeURIComponent(msg), 'whatsapp', 'kvc-c-whatsapp', 'WhatsApp'),
          opt('https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(linkUrl), 'linkedin', 'kvc-c-linkedin', 'LinkedIn'),
          opt('mailto:?subject=' + encodeURIComponent(_('Tarjeta digital · ') + p.name) + '&body=' + encodeURIComponent(msg), 'mail', 'kvc-c-email', _('Correo')),
          h('button', { type: 'button', class: 'kvc-share-opt kvc-c-qr', on: { click: function () { modalHost.replaceChildren(); setView('qr'); } } },
            h('span', { class: 'kvc-share-ic' }, icon('qr-code')), h('span', { text: _('Código QR') }))),
        h('div', { class: 'kvc-copy' },
          h('input', { class: 'kvc-input', value: linkUrl, readonly: true, 'aria-label': _('Enlace de la tarjeta') }),
          h('button', { type: 'button', class: 'kvc-btn-s', on: { click: function () { copy(linkUrl, _('Enlace copiado')); } } }, icon('copy'), h('span', { text: _('Copiar') }))));
    }
    var installEvt = null;
    function onBip(e) { e.preventDefault(); installEvt = e; }
    if (typeof window !== 'undefined' && !opts.preview) {
      window.addEventListener('beforeinstallprompt', onBip);
      cleanups.push(function () { window.removeEventListener('beforeinstallprompt', onBip); });
    }
    function homeModal() {
      var step = function (t, d) { return h('div', { class: 'kvc-home-step' }, h('strong', { text: t }), h('span', { text: d })); };
      return h('div', null,
        h('h3', { class: 'kvc-modal-t', text: _('Agregar a inicio') }),
        h('p', { class: 'kvc-modal-s', text: _('Tenla a dos toques: agrégala a la pantalla de inicio de tu teléfono.') }),
        h('div', { class: 'kvc-home' },
          step(_('iPhone (Safari)'), _('Toca Compartir y luego «Agregar a inicio».')),
          step(_('Android (Chrome)'), _('Toca ⋮ y luego «Agregar a la pantalla principal».'))),
        installEvt ? h('div', { class: 'kvc-modal-actions' },
          h('button', { type: 'button', class: 'kvc-btn-s kvc-btn-s-primary', on: { click: function () { installEvt.prompt(); modalHost.replaceChildren(); } } }, icon('smartphone'), h('span', { text: _('Agregar ahora') }))) : null);
    }
    /* «Tu tarjeta en tu Android» (v2.3): con ?app=1 la tarjeta guía a su dueño
       para instalar la app y vincularla con SU identidad (su tarjeta de KIMOS). */
    function appModal() {
      var s2 = opts.appSetup || {};
      var ua2 = typeof navigator !== 'undefined' ? navigator.userAgent : '';
      var android2 = /Android/i.test(ua2), ios2 = /iPhone|iPad|iPod/i.test(ua2);
      var cardUrl = s2.card || baseQr;
      var cfg = s2.kimos
        ? 'card=' + encodeURIComponent(cardUrl)
        : ['url=' + encodeURIComponent(cardUrl), 'name=' + encodeURIComponent(p.name), 'title=' + encodeURIComponent(p.title), 'company=' + encodeURIComponent(p.company), 'phone=' + encodeURIComponent(p.phone), 'email=' + encodeURIComponent(p.email), 'website=' + encodeURIComponent(p.website)].join('&');
      // Chrome abre la app si está instalada; si no, descarga el APK.
      var intent = 'intent://config?' + cfg + '#Intent;scheme=kimosvcard;package=dev.kimos.vcard;S.browser_fallback_url=' + encodeURIComponent(s2.apk || '') + ';end';
      var step = function (n, t, d, btn) { return h('div', { class: 'kvc-app-step' }, h('span', { class: 'kvc-app-n', text: String(n) }), h('div', null, h('strong', { text: t }), h('small', { text: d }), btn || null)); };
      return h('div', null,
        h('h3', { class: 'kvc-modal-t', text: _('Tu tarjeta en tu teléfono') }),
        h('p', { class: 'kvc-modal-s', text: _('Esta es la tarjeta de ') + p.name + _('. Instala la app y vincúlala: quedará identificada como tú, y tus toques NFC y tus prospectos te llegarán a ti.') }),
        ios2 ? h('p', { class: 'kvc-modal-s', text: _('En iPhone no hay app: agrega esta tarjeta a tu inicio (Compartir → Agregar a inicio) y pon tu QR como fondo de pantalla (Código QR).') }) : null,
        !ios2 ? h('div', { class: 'kvc-app-steps' },
          step(1, _('Instala la app KIMOS vCard'), _('Descarga el APK y ábrelo. Si Android lo pide, permite instalar apps de este navegador.'),
            s2.apk ? a(s2.apk, 'kvc-btn-s kvc-btn-s-primary', { download: '' }, [icon('download'), h('span', { text: _('Descargar la app (APK)') })]) : null),
          step(2, _('Vincúlala con tu tarjeta'), android2 ? _('Abre la app ya identificada como tú.') : _('Abre esta página en tu Android y toca el botón.'),
            android2 ? a(intent, 'kvc-btn-s', null, [icon('smartphone'), h('span', { text: _('Abrir y vincular en la app') })]) : null)) : null,
        h('div', { class: 'kvc-copy' },
          h('input', { class: 'kvc-input', value: cardUrl, readonly: true, 'aria-label': _('Enlace de tu tarjeta') }),
          h('button', { type: 'button', class: 'kvc-btn-s', on: { click: function () { copy(cardUrl, _('Enlace copiado')); } } }, icon('copy'), h('span', { text: _('Copiar') }))),
        h('small', { class: 'kvc-app-hint', text: _('¿Ya tienes la app? En Perfil → Vincular con KIMOS, pega este enlace.') }));
    }
    function vcardModal() {
      var text = vcard(p, '');
      return h('div', null,
        h('h3', { class: 'kvc-modal-t', text: _('Datos de contacto (vCard 3.0)') }),
        h('pre', { class: 'kvc-pre', text: text }),
        h('div', { class: 'kvc-modal-actions' },
          h('button', { type: 'button', class: 'kvc-btn-s kvc-btn-s-primary', on: { click: onSave } }, icon('download'), h('span', { text: _('Descargar .vcf') })),
          h('button', { type: 'button', class: 'kvc-btn-s', on: { click: function () { copy(text, 'vCard copiada'); } } }, icon('copy'), h('span', { text: _('Copiar') }))));
    }

    /* QR (se repinta si cambia el destino en el estudio) */
    var qrSlots = [];
    function qrSlot(cls, withLogo) {
      var el = h('div', { class: 'kvc-qr-slot ' + (cls || '') });
      qrSlots.push({ el: el, logo: withLogo });
      return el;
    }
    function qrSlotFor(text) {
      var el = h('div', { class: 'kvc-qr-slot' });
      try { el.appendChild(qrSvg(text, { dark: p.theme.ink })); } catch (e) { el.textContent = text; }
      return el;
    }
    function paintQr() {
      qrSlots.forEach(function (s) {
        try { s.el.replaceChildren(qrSvg(qrUrl, { dark: p.theme.ink, logo: s.logo ? R(p.logoMark) : '' })); }
        catch (e) { s.el.textContent = _('Enlace demasiado largo para un QR'); }
      });
    }

    /* ── Cabecera ── */
    var tabs = {};
    function tab(id, icn, label) {
      tabs[id] = h('button', { type: 'button', class: 'kvc-tab', 'data-v': id, on: { click: function () { setView(id); } } },
        icon(icn), h('span', { class: 'kvc-tab-t', text: label }));
      return tabs[id];
    }
    var themeBtn = h('button', { type: 'button', class: 'kvc-ibtn', title: _('Cambiar tema'), 'aria-label': _('Cambiar tema') }, icon(dark ? 'sun' : 'moon'));
    var langBtn = h('button', { type: 'button', class: 'kvc-ibtn kvc-lang', title: _('Idioma'), 'aria-label': lang === 'es' ? 'English' : 'Español',
      on: { click: function () {
        var next = lang === 'es' ? 'en' : 'es';
        try { if (opts.storage !== false) localStorage.setItem('kvc-lang', next); } catch (e) { /* sin storage */ }
        relaunch(next, view);
      } } }, lang === 'es' ? 'EN' : 'ES');
    var header = h('header', { class: 'kvc-head' },
      h('div', { class: 'kvc-head-in' },
        h('button', { type: 'button', class: 'kvc-head-brand', on: { click: function () { setView('hub'); } } },
          h('span', { class: 'kvc-head-logo' },
            p.logoMark ? h('img', { src: R(p.logoMark), alt: '', class: 'kvc-head-mark' }) : null,
            p.logoWord ? h('img', { src: R(p.logoWord), alt: p.company, class: 'kvc-head-word' })
              : (p.logoMark && p.logoMark === p.logo ? null : h('strong', { class: 'kvc-head-co', text: p.company }))),
          h('span', { class: 'kvc-head-meta' },
            h('span', { class: 'kvc-badge', text: _('Oficial') }),
            h('span', { class: 'kvc-head-sub', text: _('Tarjeta de Contacto Ejecutiva') }))),
        h('div', { class: 'kvc-head-actions' },
          h('nav', { class: 'kvc-tabs', 'aria-label': _('Vistas') },
            tab('hub', 'contact', 'Hub'), tab('card', 'id-card', _('Tarjeta 3D')), tab('qr', 'qr-code', _('Código QR')),
            nfcOn ? tab('nfc', 'nfc', 'NFC') : null),
          h('button', { type: 'button', class: 'kvc-ibtn', title: _('Compartir tarjeta'), 'aria-label': _('Compartir'), on: { click: onShare } }, icon('share-2')),
          langBtn,
          themeBtn)));

    /* ── Vista 1: Hub ── */
    var hubList = ch.map(function (c) {
      return a(c.href, 'kvc-hl kvc-c-' + c.key + (c.key === 'whatsapp' ? ' kvc-hl-main' : ''), null, [
        h('span', { class: 'kvc-hl-ic' }, icon(c.icon)),
        h('span', { class: 'kvc-hl-txt' },
          h('strong', null, _(HUB_TITLES[c.key] || c.label), c.key === 'whatsapp' ? h('em', { class: 'kvc-chip-main', text: _('Principal') }) : null),
          h('small', { text: c.sub })),
        h('span', { class: 'kvc-hl-go' }, icon('chevron-right'))]);
    });
    // Accesos rápidos: WhatsApp (principal) y llamada. El correo vive SOLO en
    // «Canales Oficiales», para no duplicarlo.
    var pills = [];
    if (L.whatsapp) pills.push(a(L.whatsapp, 'kvc-pill kvc-pill-wa kvc-c-whatsapp', null, [icon('whatsapp'), h('span', { text: 'WhatsApp' })]));
    if (L.phone) pills.push(a(L.phone, 'kvc-pill kvc-c-phone', null, [icon('phone'), h('span', { text: _('Llamar') })]));
    // Guardar en la billetera del teléfono (solo la tarjeta de contacto). Se
    // muestra el botón que corresponde al teléfono; en computador, los dos.
    function walletRow() {
      var ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
      var ios = /iPhone|iPad|iPod/i.test(ua), android = /Android/i.test(ua);
      var btns = [];
      if (p.walletApple && !android) btns.push(a(p.walletApple, 'kvc-wallet kvc-wallet-apple kvc-c-wallet', null, [icon('wallet'), h('span', null, h('small', { text: _('Agregar a') }), h('strong', { text: 'Apple Wallet' }))]));
      if (p.walletGoogle && !ios) btns.push(a(p.walletGoogle, 'kvc-wallet kvc-wallet-google kvc-c-wallet', null, [icon('wallet'), h('span', null, h('small', { text: _('Guardar en') }), h('strong', { text: 'Google Wallet' }))]));
      return btns.length ? h('div', { class: 'kvc-wallets' }, btns) : null;
    }
    function cornerLogo(cls) {
      return p.logo ? h('a', { class: 'kvc-corner-logo ' + cls, href: L.website || null, target: L.website ? '_blank' : null, rel: 'noopener noreferrer', title: p.company },
        h('img', { src: R(p.logo), alt: p.company })) : null;
    }

    /* ── Medición (v1.3) ──
       Una visita = un envío al gateway (canal 'visita') con los canales que se
       tocaron. Se manda al ocultar la página (cambiar a WhatsApp, cerrar) y
       otra vez solo si hubo toques nuevos. Sin cookies ni identificadores. */
    var stats = { sent: false, clicks: [], saved: 0, shared: 0, lead: '', qr: 0 };
    function track(what) {
      if (!opts.statsEndpoint || opts.preview) return;
      if (what === 'save') stats.saved = 1;
      else if (what === 'share') stats.shared = 1;
      else if (what === 'qr') stats.qr = 1;
      else if (what === 'lead' || what === 'lead-wa') stats.lead = what;
      else if (stats.clicks.indexOf(what) < 0) stats.clicks.push(what);
      stats.dirty = true;
    }
    function flushStats(force) {
      if (!opts.statsEndpoint || opts.preview) return;
      if (stats.sent && !stats.dirty) return;
      if (!stats.sent && !force && !stats.dirty) { /* visita sin toques: también cuenta */ }
      var payload = JSON.stringify({
        visit: stats.sent ? '0' : '1', clicks: stats.clicks.join(','), saved: String(stats.saved), shared: String(stats.shared),
        qr: String(stats.qr), lead: stats.lead, lang: lang, view: view,
        ref: (typeof document !== 'undefined' && document.referrer ? String(document.referrer).split('/')[2] || '' : '').slice(0, 80),
        mobile: /Mobi|Android|iPhone/i.test(typeof navigator !== 'undefined' ? navigator.userAgent : '') ? '1' : '0',
        m: (opts.member && opts.member.key) || '',
        src: srcTag, go: goKey
      });
      stats.sent = true; stats.dirty = false; stats.clicks = []; stats.saved = 0; stats.shared = 0; stats.qr = 0; stats.lead = '';
      try {
        if (navigator.sendBeacon && navigator.sendBeacon(opts.statsEndpoint, new Blob([payload], { type: 'text/plain' }))) return;
      } catch (e) { /* sigue con fetch */ }
      try { fetch(opts.statsEndpoint, { method: 'POST', body: payload, keepalive: true, headers: { 'Content-Type': 'text/plain' } }).catch(function () {}); } catch (e) { /* nada */ }
    }
    if (opts.statsEndpoint && !opts.preview && typeof document !== 'undefined') {
      var onHide = function () { if (document.visibilityState === 'hidden') flushStats(true); };
      var onPageHide = function () { flushStats(true); };
      document.addEventListener('visibilitychange', onHide);
      window.addEventListener('pagehide', onPageHide);
      cleanups.push(function () { document.removeEventListener('visibilitychange', onHide); window.removeEventListener('pagehide', onPageHide); });
      // Quien abre y se queda mirando sin cambiar de app también cuenta.
      var firstT = setTimeout(function () { if (!stats.sent) flushStats(true); }, 15000);
      cleanups.push(function () { clearTimeout(firstT); });
    }
    // QR directo a un canal (…?go=whatsapp): se cuenta y se abre el canal.
    if (goKey && L[goKey] && !opts.preview && typeof location !== 'undefined') {
      track(goKey);
      flushStats(true);
      var goT = setTimeout(function () { try { location.replace(L[goKey]); } catch (e) { /* queda la tarjeta */ } }, 150);
      cleanups.push(function () { clearTimeout(goT); });
    }

    /* «Déjame tus datos» (v1.2). Con gateway (tarjeta publicada en KIMOS) el
       envío llega a la app como prospecto. Sin gateway (HTML alojado en otro
       sitio) abre WhatsApp con los datos ya escritos: nunca se pierden. */
    var leadBox = null;
    if (p.leadForm === 'on' && (opts.leadEndpoint || L.whatsapp)) {
      var direct = !opts.leadEndpoint;
      var first = (p.firstName || p.name.split(' ')[0] || '').trim();
      var f = {};
      var leadField = function (id, label, type, req, area) {
        var inp = h(area ? 'textarea' : 'input', {
          class: 'kvc-input kvc-lead-in', id: 'kvc-lead-' + id, name: id, type: area ? null : type, rows: area ? '3' : null,
          maxlength: area ? '600' : '120', autocomplete: { name: 'name', company: 'organization', email: 'email', phone: 'tel' }[id] || 'off'
        });
        f[id] = inp;
        return h('label', { class: 'kvc-lead-f' + (area ? ' kvc-lead-wide' : ''), for: 'kvc-lead-' + id }, h('span', { text: _(label) + (req ? ' *' : '') }), inp);
      };
      var hp = h('input', { type: 'text', name: '_hp', tabindex: '-1', autocomplete: 'off', class: 'kvc-hp', 'aria-hidden': 'true' });
      var leadMsg = h('p', { class: 'kvc-lead-msg', role: 'status', 'aria-live': 'polite' });
      // El botón es siempre «Enviar mis datos». Con gateway, el prospecto se
      // registra en la app; sin él (HTML no conectado), los datos le llegan
      // al dueño de la tarjeta por WhatsApp, ya escritos.
      var sendBtn = h('button', { type: 'submit', class: 'kvc-lead-send' },
        icon('send'), h('span', { text: _('Enviar mis datos') }));
      var form = h('form', { class: 'kvc-lead-form', novalidate: true },
        leadField('name', 'Nombre', 'text', true), leadField('company', 'Empresa', 'text'),
        leadField('email', 'Correo', 'email'), leadField('phone', 'WhatsApp o teléfono', 'tel'),
        leadField('message', '¿En qué te puedo ayudar?', 'text', false, true), hp, sendBtn, leadMsg);
      var setMsg = function (t, kind) { leadMsg.textContent = t; leadMsg.className = 'kvc-lead-msg' + (kind ? ' kvc-lead-' + kind : ''); };
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var v = {};
        Object.keys(f).forEach(function (k) { v[k] = String(f[k].value || '').trim(); });
        if (!v.name) { setMsg(_('Escribe tu nombre.'), 'err'); f.name.focus(); return; }
        if (!v.email && !v.phone) { setMsg(_('Deja un correo o un teléfono para responderte.'), 'err'); f.email.focus(); return; }
        if (v.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.email)) { setMsg(_('Ese correo no parece válido.'), 'err'); f.email.focus(); return; }
        if (opts.preview && direct) { setMsg(_('Vista previa: el formulario envía en la tarjeta publicada.'), ''); return; }
        lastValues = v;
        if (direct) { openWa(v); return; }
        sendBtn.disabled = true;
        setMsg(_('Enviando…'), '');
        waFallback.hidden = true;
        // text/plain = petición «simple»: sin preflight CORS, funciona desde
        // cualquier dominio. El gateway lee el cuerpo como JSON igual.
        fetch(opts.leadEndpoint, {
          method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
          body: JSON.stringify({ name: v.name, company: v.company, email: v.email, phone: v.phone, message: v.message, lang: lang,
            source: opts.preview ? 'vista previa' : (opts.source || 'tarjeta'), page: here.slice(0, 200),
            for: (opts.member && opts.member.key) || '', forName: (opts.member && opts.member.key) ? p.name : '', via: srcTag, _hp: hp.value })
        }).then(function (r) {
          sendBtn.disabled = false;
          if (r.status === 429) { setMsg(_('Demasiados envíos seguidos. Espera un minuto.'), 'err'); waFallback.hidden = false; return; }
          if (!r.ok) { setMsg(_('No se pudo enviar. Inténtalo otra vez o escríbeme por WhatsApp.'), 'err'); waFallback.hidden = false; return; }
          form.hidden = true;
          thanks.hidden = false;
          track('lead');
          if (typeof opts.onLead === 'function') { try { opts.onLead(v); } catch (e2) { /* el host decide */ } }
        }).catch(function () {
          sendBtn.disabled = false;
          setMsg(_('No se pudo enviar. Inténtalo otra vez o escríbeme por WhatsApp.'), 'err');
          waFallback.hidden = false;
        });
      });
      // Si el envío no llega (sin red, servidor caído), los datos no se pierden:
      // un toque y salen por WhatsApp.
      var lastValues = null;
      function openWa(v) {
          var txt = lang === 'en'
            ? 'Hi ' + first + ', I am ' + v.name + (v.company ? ' from ' + v.company : '') + '.' + (v.message ? ' ' + v.message.replace(/\s*$/, '').replace(/([^.!?])$/, '$1.') : '') +
              (v.email ? ' My email: ' + v.email + '.' : '') + (v.phone ? ' My phone: ' + v.phone + '.' : '')
            : 'Hola ' + first + ', soy ' + v.name + (v.company ? ' de ' + v.company : '') + '.' + (v.message ? ' ' + v.message.replace(/\s*$/, '').replace(/([^.!?])$/, '$1.') : '') +
              (v.email ? ' Mi correo: ' + v.email + '.' : '') + (v.phone ? ' Mi teléfono: ' + v.phone + '.' : '');
          var link = h('a', { href: 'https://wa.me/' + p.whatsapp + '?text=' + encodeURIComponent(txt), target: '_blank', rel: 'noopener noreferrer', style: 'display:none' });
          document.body.appendChild(link); link.click(); link.remove();
          setMsg(_('Se abrió WhatsApp con tus datos: solo falta tocar Enviar.'), 'ok');
          track('lead-wa');
      }
      var waFallback = h('button', { type: 'button', class: 'kvc-lead-fallback', hidden: true, on: { click: function () { if (lastValues) openWa(lastValues); } } },
        icon('whatsapp'), h('span', { text: _('Enviar por WhatsApp') }));
      form.appendChild(waFallback);
      var thanks = h('div', { class: 'kvc-lead-thanks', hidden: true },
        h('span', { class: 'kvc-lead-ok' }, icon('check')),
        h('strong', { text: _('¡Gracias! Te contactaré pronto.') }),
        h('button', { type: 'button', class: 'kvc-mini-btn', on: { click: function () { form.reset(); setMsg('', ''); thanks.hidden = true; form.hidden = false; } } }, _('Enviar otro')));
      leadBox = h('section', { class: 'kvc-lead', id: 'kvc-lead' },
        h('div', { class: 'kvc-divider' }, h('span', { text: _('Déjame tus datos') })),
        h('p', { class: 'kvc-lead-intro', text: _('Te contacto yo. Tus datos solo llegan a ') + (first || p.name) + '.' }),
        form, thanks);
    }

    var hub = h('section', { class: 'kvc-view kvc-hub', 'data-view': 'hub' },
      h('div', { class: 'kvc-panel' },
        h('div', { class: 'kvc-panel-bar' }),
        cornerLogo('kvc-corner-tl'),
        h('div', { class: 'kvc-profile' },
          h('div', { class: 'kvc-avatar' },
            h('div', { class: 'kvc-avatar-ring' },
              p.photo ? h('img', { src: R(p.photo), alt: p.name, class: 'kvc-avatar-img' })
                : h('div', { class: 'kvc-avatar-ph', text: (p.name || '?').split(' ').map(function (w) { return w[0]; }).slice(0, 2).join('') })),
            h('span', { class: 'kvc-verified', title: _('Perfil verificado') }, icon('check'))),
          h('h1', { class: 'kvc-name', text: p.name }),
          h('div', { class: 'kvc-role' },
            h('span', { class: 'kvc-title' }, h('span', { class: 'kvc-dot' }), p.title),
            p.company ? h('span', { class: 'kvc-company', text: p.company }) : null),
          p.tagline ? h('p', { class: 'kvc-tagline', text: p.tagline }) : null,
          h('button', { type: 'button', class: 'kvc-save', on: { click: onSave } },
            icon('user-plus', 'kvc-bounce'), h('span', { text: _('Guardar Contacto en el Teléfono') }), h('span', { class: 'kvc-save-chip', text: 'vCard .VCF' })),
          pills.length ? h('div', { class: 'kvc-pills kvc-pills-' + pills.length }, pills) : null,
          walletRow()),
        h('div', { class: 'kvc-divider' }, h('span', { text: _('Canales Oficiales') })),
        h('div', { class: 'kvc-hlist' }, hubList),
        leadBox,
        h('div', { class: 'kvc-mini' },
          h('button', { type: 'button', class: 'kvc-mini-qr', 'aria-label': _('Ver código QR'), on: { click: function () { setView('qr'); } } }, qrSlot('', false)),
          h('div', { class: 'kvc-mini-txt' },
            h('strong', { text: _('Código QR Dinámico') }),
            h('small', { text: _('Escanea para compartir o abrir en otro celular') })),
          h('button', { type: 'button', class: 'kvc-mini-btn', on: { click: function () { setView('qr'); } } }, _('Ver QR'))),
        h('div', { class: 'kvc-powered' },
          h('div', null, h('span', { text: _('Impulsado por ') }), h('strong', { text: p.company || 'KIMOS' })),
          h('small', { text: _('Ecosistema de Tarjetas Digitales Inteligentes') }))));

    /* ── Vista 2: Tarjeta 3D ── */
    var waDigits = p.whatsapp, telDigits = (p.phone || '').replace(/\D/g, '');
    var rowsDef = [
      L.whatsapp && ['whatsapp', 'whatsapp', (p.phone && telDigits === waDigits ? p.phone : '+' + waDigits) + ' · WhatsApp', L.whatsapp],
      L.phone && telDigits !== waDigits && ['phone', 'phone', p.phone, L.phone],
      L.email && ['email', 'mail', p.email, L.email],
      L.website && ['website', 'globe', prettyUrl(p.website), L.website],
      L.maps && ['maps', 'map-pin', p.address, L.maps],
      L.linkedin && ['linkedin', 'linkedin', liLabel(p.linkedin), L.linkedin],
      L.instagram && ['instagram', 'instagram', igHandle(p.instagram), L.instagram]
    ].filter(Boolean);
    var card3d = h('div', { class: 'kvc-c3d' },
      h('div', { class: 'kvc-face kvc-front' },
        h('div', { class: 'kvc-front-side' },
          h('div', { class: 'kvc-front-avatar' }, p.photo ? h('img', { src: R(p.photo), alt: p.name }) : null),
          h('div', { class: 'kvc-front-qr' }, qrSlot('kvc-front-qrbox', false), h('span', { text: _('Escanear contacto') }))),
        h('div', { class: 'kvc-front-main' },
          p.logo ? h('div', { class: 'kvc-front-logo' }, h('img', { src: R(p.logo), alt: p.company })) : null,
          h('div', { class: 'kvc-front-head' },
            h('h2', { class: 'kvc-front-name', text: p.name }),
            h('p', { class: 'kvc-front-title', text: p.title }),
            h('p', { class: 'kvc-front-co', text: p.company }),
            h('div', { class: 'kvc-front-rule' })),
          h('div', { class: 'kvc-front-rows' }, rowsDef.map(function (r) {
            return a(r[3], 'kvc-fr kvc-c-' + r[0], { on: null }, [h('span', { class: 'kvc-fr-ic' }, icon(r[1])), h('span', { class: 'kvc-fr-t', text: r[2] })]);
          })),
          h('div', { class: 'kvc-front-foot' }, h('span', { text: 'ID: ' + (p.cardId || slug(p.name).toUpperCase()) }), h('strong', { text: (p.company || 'KIMOS') + ' Ecosystem' }))),
        h('div', { class: 'kvc-sheen' })),
      h('div', { class: 'kvc-face kvc-back' },
        h('div', { class: 'kvc-back-top' },
          h('div', { class: 'kvc-chipset' }, h('span', { class: 'kvc-chip' }), icon('nfc', 'kvc-nfc')),
          h('div', { class: 'kvc-back-pass' }, h('span', { text: 'Verified Executive Pass' }), h('i', { class: 'kvc-live' }))),
        h('div', { class: 'kvc-back-mid' },
          p.logo ? h('div', { class: 'kvc-back-logo' }, h('img', { src: R(p.logo), alt: p.company })) : null,
          p.motto ? h('p', { text: p.motto }) : null),
        h('div', { class: 'kvc-back-foot' },
          h('span', { text: p.location || p.city }),
          h('span', null, h('strong', { text: prettyUrl(p.website) }), p.hashtag ? h('em', { text: p.hashtag }) : null)),
        h('div', { class: 'kvc-sheen' })));
    var flipped = false;
    function flip() { flipped = !flipped; card3d.classList.toggle('kvc-flipped', flipped); }
    var scene = h('div', { class: 'kvc-scene', on: { click: function (e) { if (!e.target.closest('a')) flip(); } } }, card3d);
    var cardView = h('section', { class: 'kvc-view kvc-cardview', 'data-view': 'card' },
      h('div', { class: 'kvc-flipbar' },
        h('span', null, icon('rotate-cw'), h('span', { text: _('Haz clic para voltear la tarjeta') })),
        h('button', { type: 'button', class: 'kvc-btn-xs', on: { click: flip } }, icon('repeat'), h('span', { text: _('Voltear') }))),
      scene,
      h('div', { class: 'kvc-card-actions' },
        h('button', { type: 'button', class: 'kvc-btn-s kvc-btn-s-primary', on: { click: onSave } }, icon('download'), h('span', { text: _('Descargar Contacto (vCard)') })),
        opts.preview ? null : h('button', { type: 'button', class: 'kvc-btn-s', on: { click: function () { window.print(); } } }, icon('printer'), h('span', { text: _('Imprimir Tarjeta') })),
        h('button', { type: 'button', class: 'kvc-btn-s', on: { click: onShare } }, icon('share-2'), h('span', { text: _('Compartir') }))));

    /* ── Vista 3: Código QR ── */
    /* Acceso a las herramientas NFC desde Código QR (solo donde se puede grabar). */
    function nfcBox() {
      if (!canNfc) return null;
      return h('div', { class: 'kvc-nfc' },
        h('button', { type: 'button', class: 'kvc-btn-s kvc-nfc-btn', on: { click: function () {
          if (!tabs.nfc) relaunch(lang, 'nfc', { nfcTools: true }); else setView('nfc');
        } } }, icon('nfc'), h('span', { text: _('Grabar en tarjeta NFC') })));
    }
    var urlInput = h('input', { class: 'kvc-input kvc-mono', value: qrUrl, 'aria-label': _('Enlace de destino del QR'), spellcheck: 'false' });
    var urlMsg = h('small', { class: 'kvc-field-err' });
    // Destinos sugeridos: todos son enlaces https reales que abren el canal
    // directamente al escanear. La tarjeta digital es el destino por defecto.
    // Con medición activa, los QR a un canal pasan un instante por la tarjeta
    // (…?go=whatsapp&src=qr): se cuenta el escaneo y se abre el canal.
    var measured = !!opts.statsEndpoint && isCard && /^https?:\/\//.test(baseQr);
    var via = function (k) { return measured ? baseQr + (baseQr.indexOf('?') >= 0 ? '&' : '?') + 'go=' + k + '&src=' + (opts.qrSrc || 'qr') : L[k]; };
    var dests = [{ key: 'card', icon: 'contact', label: _('Tarjeta digital'), url: qrCard }];
    if (L.whatsapp) dests.push({ key: 'whatsapp', icon: 'whatsapp', label: 'WhatsApp', url: via('whatsapp') });
    if (L.website) dests.push({ key: 'website', icon: 'globe', label: _('Sitio web'), url: via('website') });
    if (L.instagram) dests.push({ key: 'instagram', icon: 'instagram', label: 'Instagram', url: via('instagram') });
    if (L.linkedin) dests.push({ key: 'linkedin', icon: 'linkedin', label: 'LinkedIn', url: via('linkedin') });
    if (p.name && (p.phone || p.email)) dests.push({ key: 'vcard', icon: 'user-plus', label: _('Contacto sin internet'), url: vcardLite(p) });
    var destBtns = [];
    var destHint = h('small', { class: 'kvc-dest-hint' });
    function markDest() {
      var cur = dests.filter(function (d) { return d.url === qrUrl; })[0];
      destBtns.forEach(function (b) { b.classList.toggle('kvc-on', !!cur && b.getAttribute('data-k') === cur.key); });
      destHint.textContent = !cur ? _('Destino personalizado.')
        : cur.key === 'card' ? _('Al escanear se abre tu tarjeta digital con todos tus canales.')
        : cur.key === 'vcard' ? _('El contacto va dentro del QR: se guarda en la agenda sin conexión.')
        : measured ? _('Al escanear se abre ') + cur.label + _(' (pasa un instante por tu tarjeta para contarlo en el Informe).')
        : _('Al escanear se abre directamente ') + cur.label + '.';
    }
    function setDest(u) {
      qrUrl = u;
      urlInput.value = u.indexOf('BEGIN:VCARD') === 0 ? 'vCard · ' + p.name : u;
      urlInput.readOnly = u.indexOf('BEGIN:VCARD') === 0;
      urlMsg.textContent = ''; paintQr(); markDest();
    }
    var destRow = h('div', { class: 'kvc-dests', role: 'group', 'aria-label': _('Destino del QR') }, dests.map(function (d) {
      var b = h('button', { type: 'button', class: 'kvc-dest kvc-c-' + (d.key === 'card' || d.key === 'vcard' ? 'qr' : d.key), 'data-k': d.key, on: { click: function () { setDest(d.url); } } },
        icon(d.icon), h('span', { text: d.label }));
      destBtns.push(b);
      return b;
    }));
    urlInput.addEventListener('input', function () {
      var v = urlInput.value.trim();
      var c = checkQrUrl(v || qrCard);
      urlMsg.textContent = c.ok ? (c.warn || '') : c.reason + _(' El QR sigue apuntando a ') + qrUrl;
      if (c.ok) { qrUrl = v || qrCard; paintQr(); }
      markDest();
    });
    markDest();
    var qrView = h('section', { class: 'kvc-view kvc-qrview', 'data-view': 'qr' },
      h('div', { class: 'kvc-panel kvc-panel-qr' },
        cornerLogo('kvc-corner-tr'),
        h('span', { class: 'kvc-kicker' }, icon('qr-code'), h('span', { text: _('Generador Dinámico ') + (p.company.replace(/\.ai$/i, '').toUpperCase() || 'KIMOS') })),
        h('h2', { class: 'kvc-qr-title', text: _('Código QR Oficial') }),
        h('p', { class: 'kvc-qr-sub', text: _('Apunta la cámara de cualquier teléfono para abrir instantáneamente la tarjeta virtual y canales de contacto.') }),
        h('div', { class: 'kvc-qr-frame' }, h('div', { class: 'kvc-qr-white' }, qrSlot('kvc-qr-big', true))),
        h('div', { class: 'kvc-field' },
          h('label', null, h('span', { text: _('Enlace de Destino del QR:') }), h('em', { text: '100% Dinámico' })),
          destRow,
          h('div', { class: 'kvc-field-row' }, urlInput,
            h('button', { type: 'button', class: 'kvc-reset', title: _('Volver a la tarjeta digital'), on: { click: function () { setDest(qrCard); } } }, _('Actual'))),
          destHint,
          urlMsg,
          h('small', { text: _('Puedes personalizar el enlace a tu propio dominio si lo requieres. Solo se aceptan direcciones https:// públicas.') })),
        nfcBox(),
        h('div', { class: 'kvc-lock' },
          h('span', { text: _('Fondo de pantalla con tu QR') }),
          h('button', { type: 'button', class: 'kvc-btn-s', on: { click: function () { lockPng('iphone'); } } }, icon('smartphone'), h('span', { text: 'iPhone' })),
          h('button', { type: 'button', class: 'kvc-btn-s', on: { click: function () { lockPng('android'); } } }, icon('smartphone'), h('span', { text: 'Android' }))),
        h('div', { class: 'kvc-qr-actions' },
          h('button', { type: 'button', class: 'kvc-btn-s kvc-btn-s-primary', on: { click: onQrPng } }, icon('download'), h('span', { text: _('Descargar PNG HD') })),
          h('button', { type: 'button', class: 'kvc-btn-s', on: { click: function () { copy(qrUrl, _('Enlace copiado')); } } }, icon('copy'), h('span', { text: _('Copiar Enlace') })))));

    /* ── Vista 4: Herramientas NFC (v2.1) ──
       Como NFC Tools: elegir qué grabar, grabar, verificar leyendo la
       etiqueta, borrar y bloquear. Web NFC existe en Chrome para Android; en
       iPhone se graba con la app NFC Tools pegando el mismo enlace. */
    var nfcView = null;
    if (nfcOn) {
      var nfcCard = withSrc(baseQr, 'nfc');
      var payloads = [
        { key: 'card', icon: 'contact', label: _('Mi página de perfil'), sub: _('Abre tu tarjeta con todos tus canales. Recomendado.'), type: 'url', value: nfcCard }
      ];
      if (p.name && (p.phone || p.email)) payloads.push({ key: 'vcard', icon: 'user-plus', label: _('Mi contacto (sin internet)'), sub: _('Guarda tu contacto directo en la agenda, aunque no haya señal.'), type: 'mime', value: vcardLite(p) });
      if (L.whatsapp) payloads.push({ key: 'whatsapp', icon: 'whatsapp', label: _('WhatsApp directo'), sub: _('Abre un chat contigo con el mensaje inicial.'), type: 'url', value: L.whatsapp });
      var sel = payloads[0];
      var utf8len = function (t) { try { return new TextEncoder().encode(t).length; } catch (e) { return t.length; } };
      var ndefBytes = function (pl) {
        if (pl.type === 'mime') return utf8len(pl.value) + 'text/vcard'.length + 7;
        var v = pl.value.replace(/^https:\/\/www\./, '').replace(/^https:\/\//, '');
        return utf8len(v) + 1 + 7;
      };
      var tagFor = function (n) {
        return n <= 137 ? 'NTAG213' : n <= 492 ? 'NTAG215' : n <= 868 ? 'NTAG216' : '';
      };
      var nfcLog = h('ol', { class: 'kvc-nfc-log', 'aria-live': 'polite' });
      var say = function (t, kind) {
        var li = h('li', { class: kind ? 'kvc-nfc-' + kind : '' }, h('span', { text: new Date().toLocaleTimeString(lang === 'en' ? 'en-US' : 'es-CL', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) }), h('strong', { text: t }));
        nfcLog.insertBefore(li, nfcLog.firstChild);
      };
      var sizeEl = h('p', { class: 'kvc-nfc-size' });
      var optBtns = [];
      var paintSel = function () {
        optBtns.forEach(function (b) { b.classList.toggle('kvc-on', b.getAttribute('data-k') === sel.key); });
        var n = ndefBytes(sel), t = tagFor(n);
        sizeEl.textContent = n + ' bytes · ' + (t ? _('cabe en una etiqueta ') + t + (t === 'NTAG213' ? _(' o mayor') : t === 'NTAG215' ? _(' o NTAG216') : '') : _('demasiado grande para una etiqueta NTAG; usa «Mi página de perfil»'));
      };
      var opts2 = h('div', { class: 'kvc-nfc-opts', role: 'radiogroup', 'aria-label': _('Qué grabar') }, payloads.map(function (pl) {
        var b = h('button', { type: 'button', role: 'radio', class: 'kvc-nfc-opt', 'data-k': pl.key, on: { click: function () { sel = pl; paintSel(); } } },
          h('span', { class: 'kvc-nfc-opt-ic kvc-c-' + (pl.key === 'card' ? 'qr' : pl.key === 'vcard' ? 'email' : pl.key) }, icon(pl.icon)),
          h('span', { class: 'kvc-nfc-opt-t' }, h('strong', { text: pl.label }), h('small', { text: pl.sub })));
        optBtns.push(b);
        return b;
      }));
      var record = function (pl) {
        return pl.type === 'mime'
          ? { recordType: 'mime', mediaType: 'text/vcard', data: new TextEncoder().encode(pl.value) }
          : { recordType: 'url', data: pl.value };
      };
      var busyBtn = null;
      var run = function (btn, fn) {
        if (busyBtn) return;
        busyBtn = btn; btn.disabled = true;
        var done = function () { busyBtn = null; btn.disabled = false; };
        try { Promise.resolve(fn()).then(done, function (e) { say(_('No se pudo: ') + ((e && e.message) || e), 'err'); done(); }); }
        catch (e) { say(_('No se pudo: ') + ((e && e.message) || e), 'err'); done(); }
      };
      var decode = function (rec) {
        if (!rec) return '';
        if (rec.recordType === 'empty') return '';
        try { return new TextDecoder(rec.encoding || 'utf-8').decode(rec.data); } catch (e) { return ''; }
      };
      var bWrite = h('button', { type: 'button', class: 'kvc-btn-s kvc-btn-s-primary' }, icon('nfc'), h('span', { text: _('Grabar') }));
      var bVerify = h('button', { type: 'button', class: 'kvc-btn-s' }, icon('check'), h('span', { text: _('Verificar') }));
      var bErase = h('button', { type: 'button', class: 'kvc-btn-s' }, icon('trash-2'), h('span', { text: _('Borrar') }));
      var bLock = h('button', { type: 'button', class: 'kvc-btn-s kvc-nfc-lock' }, icon('lock'), h('span', { text: _('Bloquear') }));
      var lockArmed = false;
      bWrite.addEventListener('click', function () {
        run(bWrite, function () {
          say(_('Acerca la etiqueta NFC a la parte trasera del teléfono…'));
          return new window.NDEFReader().write({ records: [record(sel)] }, { overwrite: true }).then(function () {
            say(_('Grabada: ') + sel.label + ' (' + ndefBytes(sel) + ' bytes).', 'ok');
            track('nfc');
          });
        });
      });
      bVerify.addEventListener('click', function () {
        run(bVerify, function () {
          return new Promise(function (resolve, reject) {
            var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
            var r = new window.NDEFReader();
            var to = setTimeout(function () { if (ctrl) ctrl.abort(); reject(new Error(_('no se detectó ninguna etiqueta en 20 segundos'))); }, 20000);
            r.onreading = function (ev) {
              clearTimeout(to); if (ctrl) ctrl.abort();
              var recs = (ev && ev.message && ev.message.records) || [];
              var got = decode(recs[0]);
              var match = payloads.filter(function (pl) { return pl.value === got; })[0];
              if (!recs.length || !got) say(_('La etiqueta está vacía.'), 'err');
              else if (match) say(_('Verificada: la etiqueta abre ') + match.label.toLowerCase() + '.', 'ok');
              else say(_('La etiqueta tiene otro contenido: ') + got.slice(0, 80), 'err');
              resolve();
            };
            r.onreadingerror = function () { say(_('No se pudo leer la etiqueta. Inténtalo otra vez.'), 'err'); };
            say(_('Acerca la etiqueta para leerla…'));
            r.scan(ctrl ? { signal: ctrl.signal } : undefined).catch(function (e) { clearTimeout(to); reject(e); });
          });
        });
      });
      bErase.addEventListener('click', function () {
        run(bErase, function () {
          say(_('Acerca la etiqueta NFC a la parte trasera del teléfono…'));
          return new window.NDEFReader().write({ records: [{ recordType: 'empty' }] }, { overwrite: true }).then(function () { say(_('Etiqueta borrada.'), 'ok'); });
        });
      });
      bLock.addEventListener('click', function () {
        var r = new window.NDEFReader();
        if (typeof r.makeReadOnly !== 'function') { say(_('Este Chrome no permite bloquear etiquetas. Actualízalo o usa NFC Tools.'), 'err'); return; }
        if (!lockArmed) {
          lockArmed = true; bLock.classList.add('kvc-armed');
          bLock.lastChild.textContent = _('Tocar otra vez: es permanente');
          say(_('Bloquear impide volver a grabar la etiqueta, para siempre. Verifícala antes.'), 'warn');
          setTimeout(function () { lockArmed = false; bLock.classList.remove('kvc-armed'); bLock.lastChild.textContent = _('Bloquear'); }, 6000);
          return;
        }
        lockArmed = false; bLock.classList.remove('kvc-armed'); bLock.lastChild.textContent = _('Bloquear');
        run(bLock, function () {
          say(_('Acerca la etiqueta NFC a la parte trasera del teléfono…'));
          return r.makeReadOnly().then(function () { say(_('Etiqueta bloqueada: ya nadie puede regrabarla.'), 'ok'); });
        });
      });
      var copyLink = h('button', { type: 'button', class: 'kvc-btn-s', on: { click: function () { copy(sel.value, _('Contenido copiado')); } } }, icon('copy'), h('span', { text: _('Copiar contenido') }));
      var ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
      var isIos = /iPhone|iPad|iPod/i.test(ua), isAndroid = /Android/i.test(ua);
      var openHere = baseQr.replace(/([?&])src=[^&]*&?/, '$1').replace(/[?&]$/, '');
      openHere = openHere + (openHere.indexOf('?') >= 0 ? '&' : '?') + 'nfc=1';
      var guide;
      if (canNfc) guide = h('p', { class: 'kvc-nfc-status kvc-nfc-ok' }, icon('check'), h('span', { text: _('Este teléfono puede grabar etiquetas NFC.') }));
      else if (isIos) guide = h('div', { class: 'kvc-nfc-guide' },
        h('p', { class: 'kvc-nfc-status' }, h('span', { text: _('En iPhone, Safari no puede grabar NFC. Usa la app gratuita NFC Tools:') })),
        h('ol', null,
          h('li', { text: _('Toca «Copiar contenido» (abajo).') }),
          h('li', { text: _('En NFC Tools: Escribir → Añadir un registro → URL/URI (o Contacto) → pega.') }),
          h('li', { text: _('Toca Escribir y acerca la etiqueta a la parte superior del iPhone.') })));
      else guide = h('div', { class: 'kvc-nfc-guide' },
        h('p', { class: 'kvc-nfc-status' }, h('span', { text: isAndroid ? _('Abre esta página en Chrome para grabar desde aquí.') : _('Para grabar, abre esta página en un teléfono Android con Chrome. Escanea:') })),
        isAndroid ? null : h('div', { class: 'kvc-nfc-qr' }, qrSlotFor(openHere)));
      nfcView = h('section', { class: 'kvc-view kvc-nfcview', 'data-view': 'nfc' },
        h('div', { class: 'kvc-panel kvc-panel-qr' },
          cornerLogo('kvc-corner-tr'),
          h('span', { class: 'kvc-kicker' }, icon('nfc'), h('span', { text: _('Herramientas NFC') })),
          h('h2', { class: 'kvc-qr-title', text: _('Tu tarjeta NFC') }),
          h('p', { class: 'kvc-qr-sub', text: _('Graba tu tarjeta en una tarjeta o llavero NFC: al acercar un teléfono, se abre al instante. El QR sigue de respaldo.') }),
          guide,
          h('div', { class: 'kvc-field' }, h('label', null, h('span', { text: _('Qué grabar') })), opts2, sizeEl),
          h('div', { class: 'kvc-nfc-actions' }, canNfc ? [bWrite, bVerify, bErase, bLock] : null, copyLink),
          nfcLog,
          h('div', { class: 'kvc-nfc-more' },
            h('strong', { text: _('Sticker en la carcasa') }),
            h('p', { text: _('Pega un sticker NTAG213/215 por fuera de la funda, en la parte de abajo: la antena NFC del teléfono suele estar al centro, así tu teléfono no lo lee a cada rato y quien acerque el suyo (Android o iPhone) abre tu tarjeta sin instalar nada.') }),
            opts.androidApp ? h('strong', { text: _('App KIMOS vCard para Android') }) : null,
            opts.androidApp ? h('p', { text: _('Comparte acercando tu teléfono al de la otra persona, graba etiquetas, y pon tu QR en un widget o en la pantalla de bloqueo. Reemplaza a NFC Tools y a los emuladores de etiquetas.') }) : null,
            opts.androidApp ? h('div', { class: 'kvc-nfc-actions' },
              a(opts.androidApp, 'kvc-btn-s kvc-btn-s-primary', { download: '' }, [icon('download'), h('span', { text: _('Descargar la app (APK)') })]),
              a('kimosvcard://config?' + ['url=' + encodeURIComponent(baseQr.replace(/([?&])(nfc|src)=[^&]*&?/g, '$1').replace(/[?&]$/, '')), 'name=' + encodeURIComponent(p.name), 'title=' + encodeURIComponent(p.title), 'company=' + encodeURIComponent(p.company), 'phone=' + encodeURIComponent(p.phone), 'email=' + encodeURIComponent(p.email), 'website=' + encodeURIComponent(p.website)].join('&'),
                'kvc-btn-s', null, [icon('smartphone'), h('span', { text: _('Configurar la app con esta tarjeta') })])) : null),
          h('p', { class: 'kvc-nfc-tip', text: _('Etiquetas recomendadas: NTAG215 o NTAG216 (tarjeta PVC, llavero o sticker). Las tarjetas metálicas necesitan antena «on-metal».') })));
      paintSel();
    }

    /* ── Pie ── */
    var footer = h('footer', { class: 'kvc-foot' },
      h('div', { class: 'kvc-foot-in' },
        h('p', { text: '© ' + new Date().getFullYear() + ' ' + (p.company || '') + ' • ' + p.name + _('. Todos los derechos reservados.') }),
        h('div', { class: 'kvc-foot-links' },
          L.website ? a(L.website, '', null, [prettyUrl(p.website)]) : null,
          L.linkedin ? h('span', { text: '•' }) : null,
          L.linkedin ? a(L.linkedin, '', null, ['LinkedIn']) : null,
          h('span', { text: '•' }),
          h('button', { type: 'button', on: { click: function () { openModal(vcardModal()); } } }, _('Ver Datos vCard')),
          opts.preview ? null : h('span', { text: '•' }),
          opts.preview ? null : h('button', { type: 'button', class: 'kvc-home-link', on: { click: function () { openModal(homeModal()); } } }, _('Agregar a inicio')))));

    var bg = h('div', { class: 'kvc-bg', 'aria-hidden': 'true' }, contour('kvc-bg-a', 5), contour('kvc-bg-b', 3));
    var wrap = h('div', {
      class: 'kvc' + (dark ? ' kvc-dark' : '') + (opts.preview ? ' kvc-preview' : ''),
      style: '--kvc-primary:' + p.theme.primary + ';--kvc-ink:' + p.theme.ink + ';--kvc-soft:' + p.theme.soft + ';--kvc-accent:' + p.theme.accent +
        (p.font ? ';font-family:"' + p.font + '","Plus Jakarta Sans",Inter,-apple-system,"Segoe UI",Roboto,sans-serif' : '')
    }, bg, header, h('main', { class: 'kvc-body' }, hub, cardView, qrView, nfcView), footer, modalHost, toastEl);

    wrap.addEventListener('click', function (e) {
      var el = e.target && e.target.closest ? e.target.closest('a[class*="kvc-c-"], a.kvc-pill, a.kvc-fr, a.kvc-hl, a.kvc-q') : null;
      if (!el) return;
      var m = /kvc-c-(\w+)/.exec(el.className || '');
      if (m) track(m[1]);
    }, true);

    function setView(v) {
      view = v;
      if (v === 'nfc' && !nfcView) v = 'hub';
      view = v;
      [hub, cardView, qrView, nfcView].forEach(function (s) { if (s) s.hidden = s.getAttribute('data-view') !== v; });
      Object.keys(tabs).forEach(function (k) { tabs[k].classList.toggle('kvc-tab-on', k === v); tabs[k].setAttribute('aria-pressed', k === v ? 'true' : 'false'); });
    }
    themeBtn.addEventListener('click', function () {
      dark = !dark;
      wrap.classList.toggle('kvc-dark', dark);
      themeBtn.replaceChildren(icon(dark ? 'sun' : 'moon'));
      try { if (opts.storage !== false) localStorage.setItem('kvc-theme', dark ? 'dark' : 'light'); } catch (e) { /* sin storage */ }
    });
    function onKey(e) { if (e.key === 'Escape') modalHost.replaceChildren(); }
    document.addEventListener('keydown', onKey);
    cleanups.push(function () { document.removeEventListener('keydown', onKey); });

    setView(view);
    paintQr();
    if (opts.appSetup && qs.get('app') === '1' && !opts.preview) setTimeout(function () { openModal(appModal()); }, 300);
    while (root.firstChild) root.removeChild(root.firstChild);
    root.appendChild(wrap);
    return {
      qrUrl: function () { return qrUrl; },
      profile: p,
      lang: lang,
      nfc: !!nfcView,
      setView: setView,
      destroy: function () { cleanups.forEach(function (f) { f(); }); clearTimeout(toastT); }
    };
  }

  /* Contornos de fondo (la «huella» de la marca). */
  function contour(cls, n) {
    var svg = document.createElementNS(SVGNS, 'svg');
    svg.setAttribute('viewBox', '0 0 600 600');
    svg.setAttribute('class', cls);
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    for (var i = 0; i < n; i++) {
      var o = i * 20, y = 100 + i * 30;
      var path = document.createElementNS(SVGNS, 'path');
      path.setAttribute('d', 'M' + (50 + o) + ' 300 C ' + (150 + o / 2) + ' ' + y + ', ' + (350 - o / 2) + ' ' + y + ', ' + (550 - o) + ' 300 C ' + (450 - o) + ' ' + (600 - y) + ', ' + (250 + o / 2) + ' ' + (600 - y) + ', ' + (50 + o) + ' 300');
      path.setAttribute('stroke-width', String(1.5 - i * 0.2));
      svg.appendChild(path);
    }
    return svg;
  }

  /* ── Imagen para compartir (v1.3) ──
     1200×630, el formato que WhatsApp, LinkedIn y Slack muestran como vista
     previa del enlace. Se dibuja en canvas con la marca de la tarjeta. */
  function loadImg(src) {
    return new Promise(function (res) {
      if (!src) return res(null);
      var im = new Image(); im.crossOrigin = 'anonymous';
      im.onload = function () { res(im); }; im.onerror = function () { res(null); };
      im.src = src;
    });
  }
  function shareImage(profile, o) {
    o = o || {};
    var p = localize(normalize(profile), o.lang || 'es');
    var R = function (s) { return resolveImg(s, o.resolve); };
    var W = 1200, H = 630;
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var g = c.getContext('2d');
    var F = '"Plus Jakarta Sans", Inter, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
    var qrSrc = o.qrUrl ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(qrSvg(o.qrUrl, { dark: p.theme.ink }))) : '';
    return Promise.all([loadImg(R(p.photo)), loadImg(R(p.logo)), loadImg(qrSrc)]).then(function (im) {
      var photo = im[0], logo = im[1], qr = im[2];
      g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, W, H);
      // panel suave de la marca
      g.fillStyle = p.theme.soft; g.fillRect(0, 0, 420, H);
      g.fillStyle = p.theme.ink; g.fillRect(420, 0, 6, H);
      var grad = g.createLinearGradient(0, 0, W, 0); grad.addColorStop(0, p.theme.primary); grad.addColorStop(1, p.theme.accent);
      g.fillStyle = grad; g.fillRect(0, 0, W, 10);
      // ondas
      g.save(); g.globalAlpha = 0.18; g.strokeStyle = p.theme.primary; g.lineWidth = 1.4;
      for (var i = 0; i < 14; i++) { g.beginPath(); var x = 760 + i * 26; g.moveTo(x, -10); g.bezierCurveTo(x + 120, 180, x - 140, 380, x + 60, H + 10); g.stroke(); }
      g.restore();
      // foto
      var cx = 210, cy = 210, r = 130;
      g.save(); g.beginPath(); g.arc(cx, cy, r + 8, 0, Math.PI * 2); g.fillStyle = grad; g.fill(); g.restore();
      g.save(); g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.closePath(); g.clip();
      g.fillStyle = '#FFFFFF'; g.fillRect(cx - r, cy - r, r * 2, r * 2);
      if (photo) { var s = Math.max((r * 2) / photo.naturalWidth, (r * 2) / photo.naturalHeight); var w = photo.naturalWidth * s, hh = photo.naturalHeight * s; g.drawImage(photo, cx - w / 2, cy - hh * 0.4, w, hh); }
      else { g.fillStyle = p.theme.primary; g.font = '800 96px ' + F; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText((p.name || '?').split(' ').map(function (x) { return x[0]; }).slice(0, 2).join(''), cx, cy); }
      g.restore();
      // logo
      if (logo) {
        var lh = 120, lw = logo.naturalWidth * (lh / logo.naturalHeight);
        if (lw > 260) { lw = 260; lh = logo.naturalHeight * (lw / logo.naturalWidth); }
        g.fillStyle = '#FFFFFF'; roundRect(g, cx - lw / 2 - 16, 400, lw + 32, lh + 24, 18); g.fill();
        g.drawImage(logo, cx - lw / 2, 412, lw, lh);
      }
      // textos
      g.textAlign = 'left'; g.textBaseline = 'alphabetic';
      var X = 480;
      g.fillStyle = p.theme.ink; g.font = '800 62px ' + F; fitText(g, p.name, X, 150, 660, 62, '800', F);
      g.fillStyle = p.theme.primary; g.font = '800 30px ' + F; fitText(g, (p.title || '').toUpperCase(), X, 200, 660, 30, '800', F);
      g.fillStyle = '#475569'; g.font = '600 28px ' + F; g.fillText(p.company || '', X, 242);
      g.fillStyle = grad; g.fillRect(X, 270, 180, 6);
      var rows = [];
      if (p.phone || p.whatsapp) rows.push(['#10B981', (p.phone || '+' + p.whatsapp) + '  ·  WhatsApp']);
      if (p.email) rows.push(['#C084FC', p.email]);
      if (p.website) rows.push(['#0EA5E9', prettyUrl(p.website)]);
      if (p.instagram) rows.push(['#DB2777', igHandle(p.instagram)]);
      g.font = '500 27px ' + F;
      rows.slice(0, 4).forEach(function (row, k) {
        var y = 336 + k * 50;
        g.fillStyle = row[0]; g.beginPath(); g.arc(X + 9, y - 9, 9, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#1E293B'; fitText(g, row[1], X + 32, y, qr ? 480 : 640, 27, '500', F);
      });
      if (qr) {
        g.fillStyle = '#FFFFFF'; roundRect(g, W - 230, H - 236, 196, 196, 20); g.fill();
        g.strokeStyle = '#E2E8F0'; g.lineWidth = 2; roundRect(g, W - 230, H - 236, 196, 196, 20); g.stroke();
        g.drawImage(qr, W - 220, H - 226, 176, 176);
      }
      return new Promise(function (res, rej) { c.toBlob(function (b) { b ? res(b) : rej(new Error('PNG')); }, 'image/png'); });
    });
  }
  /* Fondo de pantalla de bloqueo (v2.2): el QR en la franja central, lejos del
     reloj (arriba) y de la linterna/cámara (abajo). Tamaños de iPhone y Android. */
  var SCREENS = { iphone: [1179, 2556], android: [1080, 2400] };
  function lockscreenImage(profile, o) {
    o = o || {};
    var p = localize(normalize(profile), o.lang || 'es');
    var sz = SCREENS[o.device] || SCREENS.iphone, W = sz[0], H = sz[1];
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var g = c.getContext('2d');
    var F = '"Plus Jakarta Sans", Inter, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
    var bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, p.theme.ink); bg.addColorStop(0.55, p.theme.primary); bg.addColorStop(1, p.theme.accent);
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.save(); g.globalAlpha = 0.14; g.strokeStyle = '#FFFFFF'; g.lineWidth = 2;
    for (var i = 0; i < 16; i++) { g.beginPath(); var x = -200 + i * 90; g.moveTo(x, H * 0.62); g.bezierCurveTo(x + 260, H * 0.72, x - 120, H * 0.86, x + 180, H + 20); g.stroke(); }
    g.restore();
    var qs = Math.round(W * 0.58), qx = (W - qs) / 2, qy = Math.round(H * 0.40), pad = Math.round(W * 0.05);
    var qrSrc = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(qrSvg(o.qrUrl || p.publicUrl || links(p).website, { dark: p.theme.ink })));
    return Promise.all([loadImg(qrSrc), loadImg(resolveImg(p.photo, o.resolve))]).then(function (im) {
      g.fillStyle = '#FFFFFF'; roundRect(g, qx - pad, qy - pad, qs + pad * 2, qs + pad * 2 + W * 0.17, W * 0.06); g.fill();
      if (im[0]) g.drawImage(im[0], qx, qy, qs, qs);
      g.textAlign = 'center';
      g.fillStyle = p.theme.ink; g.font = '800 ' + Math.round(W * 0.052) + 'px ' + F;
      fitText(g, p.name, W / 2, qy + qs + W * 0.085, qs + pad, Math.round(W * 0.052), '800', F);
      g.fillStyle = p.theme.primary; g.font = '800 ' + Math.round(W * 0.032) + 'px ' + F;
      fitText(g, (p.title || '').toUpperCase() + (p.company ? ' · ' + p.company : ''), W / 2, qy + qs + W * 0.135, qs + pad, Math.round(W * 0.032), '800', F);
      g.fillStyle = '#FFFFFF'; g.font = '700 ' + Math.round(W * 0.042) + 'px ' + F;
      g.fillText(o.lang === 'en' ? 'Scan to connect' : 'Escanea para conectar', W / 2, qy - pad - W * 0.05);
      if (im[1]) {
        var r = W * 0.075, cx = W / 2, cy = qy - pad - W * 0.16;
        g.save(); g.beginPath(); g.arc(cx, cy, r + 6, 0, Math.PI * 2); g.fillStyle = '#FFFFFF'; g.fill(); g.restore();
        g.save(); g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.clip();
        var s2 = Math.max((r * 2) / im[1].naturalWidth, (r * 2) / im[1].naturalHeight);
        g.drawImage(im[1], cx - im[1].naturalWidth * s2 / 2, cy - im[1].naturalHeight * s2 * 0.4, im[1].naturalWidth * s2, im[1].naturalHeight * s2); g.restore();
      }
      return new Promise(function (res, rej) { c.toBlob(function (b) { b ? res(b) : rej(new Error('PNG')); }, 'image/png'); });
    });
  }
  function roundRect(g, x, y, w, h2, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h2, r); g.arcTo(x + w, y + h2, x, y + h2, r);
    g.arcTo(x, y + h2, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function fitText(g, t, x, y, maxW, size, weight, F) {
    var s2 = size;
    g.font = weight + ' ' + s2 + 'px ' + F;
    while (g.measureText(t).width > maxW && s2 > 14) { s2 -= 2; g.font = weight + ' ' + s2 + 'px ' + F; }
    g.fillText(t, x, y);
  }

  /* ── Estilos de la tarjeta (todo bajo .kvc) ─────────────────────────── */
  var CSS = "/* KIMOS vCard — interfaz de la tarjeta (Hub · Tarjeta 3D · Código QR).\n   Todo bajo .kvc. Los colores son tokens con nombre: marca FIGIT por\n   defecto y re-definibles por perfil (--kvc-primary/ink/soft/accent). */\n.kvc {\n  --kvc-primary: #0052FF;\n  --kvc-ink: #0D366B;\n  --kvc-soft: #DDF0FF;\n  --kvc-accent: #00D2FF;\n  --kvc-primary-2: color-mix(in srgb, var(--kvc-primary) 82%, #000);\n  --kvc-page: #F8FAFC;\n  --kvc-surface: #FFFFFF;\n  --kvc-head: rgba(255, 255, 255, .82);\n  --kvc-text: #0F172A;\n  --kvc-text-2: #334155;\n  --kvc-muted: #64748B;\n  --kvc-faint: #94A3B8;\n  --kvc-line: #E2E8F0;\n  --kvc-tile: #F8FAFC;\n  --kvc-pill: #F1F5F9;\n  --kvc-tint: #EDF5FF;\n  --kvc-wa: #10B981;\n  --kvc-wa-brand: #25D366;\n  --kvc-li: #0284C7;\n  --kvc-web: #4F46E5;\n  --kvc-ig: #DB2777;\n  --kvc-ig-1: #F59E0B;\n  --kvc-map: #E11D48;\n  --kvc-tel: #E53E3E;\n  --kvc-mail: var(--kvc-primary);\n  --kvc-on: #FFFFFF;\n  --kvc-shadow: 0 20px 45px -15px rgba(0, 36, 128, .14);\n  --kvc-glow: 0 0 25px -5px color-mix(in srgb, var(--kvc-primary) 50%, transparent);\n  position: relative;\n  min-height: 100%;\n  display: flex;\n  flex-direction: column;\n  overflow: hidden;\n  container-type: inline-size;\n  background: var(--kvc-page);\n  color: var(--kvc-text);\n  font-family: \"Plus Jakarta Sans\", Inter, -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, \"Helvetica Neue\", Arial, sans-serif;\n  -webkit-font-smoothing: antialiased;\n  -webkit-tap-highlight-color: transparent;\n  line-height: 1.4;\n  transition: background .3s, color .3s;\n}\n.kvc.kvc-dark {\n  --kvc-page: #070C18;\n  --kvc-surface: #0D162B;\n  --kvc-head: rgba(8, 14, 30, .82);\n  --kvc-text: #F1F5F9;\n  --kvc-text-2: #CBD5E1;\n  --kvc-muted: #94A3B8;\n  --kvc-faint: #64748B;\n  --kvc-line: #1E293B;\n  --kvc-tile: rgba(30, 41, 59, .5);\n  --kvc-pill: rgba(30, 41, 59, .8);\n  --kvc-tint: rgba(7, 22, 73, .45);\n  --kvc-li: #38BDF8;\n  --kvc-web: #818CF8;\n  --kvc-ig: #F472B6;\n  --kvc-mail: var(--kvc-accent);\n  --kvc-shadow: 0 25px 50px -12px rgba(0, 0, 0, .55);\n}\n.kvc *, .kvc *::before, .kvc *::after { box-sizing: border-box; }\n.kvc [hidden] { display: none !important; }\n.kvc a { color: inherit; text-decoration: none; }\n.kvc button { font: inherit; color: inherit; cursor: pointer; border: 0; background: none; padding: 0; }\n.kvc .kvc-i { width: 1em; height: 1em; flex: none; display: block; }\n.kvc img { display: block; }\n\n/* Fondo: contornos y patrón de puntos */\n.kvc .kvc-bg { position: absolute; inset: 0; pointer-events: none; overflow: hidden; opacity: .4; z-index: 0;\n  background-image: radial-gradient(color-mix(in srgb, var(--kvc-primary) 8%, transparent) 1px, transparent 1px); background-size: 24px 24px; }\n.kvc.kvc-dark .kvc-bg { opacity: .25; }\n.kvc .kvc-bg-a { position: absolute; right: -144px; top: -144px; width: 650px; height: 650px; color: var(--kvc-primary); opacity: .2; }\n.kvc .kvc-bg-b { position: absolute; left: -192px; bottom: -192px; width: 700px; height: 700px; color: var(--kvc-accent); opacity: .25; }\n.kvc > *:not(.kvc-bg) { position: relative; z-index: 1; }\n\n/* ── Cabecera ─────────────────────────────────────────────────────────── */\n.kvc .kvc-head { position: sticky; top: 0; z-index: 40; background: var(--kvc-head); border-bottom: 1px solid var(--kvc-line);\n  -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px); }\n.kvc.kvc-preview .kvc-head { position: relative; }\n.kvc .kvc-head-in { max-width: 896px; margin: 0 auto; padding: 0 16px; height: 64px; display: flex; align-items: center; justify-content: space-between; gap: 8px; }\n.kvc .kvc-head-brand { display: flex; align-items: center; gap: 10px; min-width: 0; text-align: left; }\n.kvc .kvc-head-logo { height: 40px; display: flex; align-items: center; gap: 6px; background: #FFFFFF; padding: 4px 8px 4px 6px; border-radius: 10px; border: 1px solid var(--kvc-line); }\n.kvc .kvc-head-mark { height: 28px; width: auto; }\n.kvc .kvc-head-word { height: 13px; width: auto; }\n.kvc .kvc-head-meta { display: flex; flex-direction: column; gap: 2px; }\n.kvc .kvc-badge { align-self: flex-start; font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: .03em; padding: 1px 6px; border-radius: 5px;\n  background: var(--kvc-tint); color: var(--kvc-primary); border: 1px solid color-mix(in srgb, var(--kvc-primary) 25%, transparent); }\n.kvc.kvc-dark .kvc-badge { color: var(--kvc-accent); }\n.kvc .kvc-head-sub { font-size: 10px; color: var(--kvc-muted); display: none; }\n.kvc .kvc-head-actions { display: flex; align-items: center; gap: 6px; }\n.kvc .kvc-tabs { display: flex; padding: 4px; gap: 2px; border-radius: 12px; background: var(--kvc-pill); border: 1px solid var(--kvc-line); }\n.kvc .kvc-tab { display: flex; align-items: center; gap: 6px; padding: 7px 10px; border-radius: 9px; font-size: 12px; font-weight: 600; color: var(--kvc-text-2); transition: all .2s; }\n.kvc .kvc-tab .kvc-i { font-size: 14px; }\n.kvc .kvc-tab:hover { color: var(--kvc-primary); }\n.kvc .kvc-tab.kvc-tab-on { color: var(--kvc-on); background: var(--kvc-primary); box-shadow: 0 2px 8px -2px color-mix(in srgb, var(--kvc-primary) 60%, transparent); }\n.kvc .kvc-tab-t { display: none; }\n.kvc .kvc-ibtn { width: 36px; height: 36px; border-radius: 12px; display: grid; place-items: center; font-size: 15px; background: var(--kvc-pill); border: 1px solid var(--kvc-line); color: var(--kvc-text-2); transition: color .2s; }\n.kvc .kvc-ibtn:hover { color: var(--kvc-primary); }\n\n/* ── Cuerpo y vistas ──────────────────────────────────────────────────── */\n.kvc .kvc-body { flex: 1; display: flex; align-items: flex-start; justify-content: center; padding: 24px 14px 32px; }\n.kvc .kvc-view { width: 100%; animation: kvc-in .45s cubic-bezier(.2, .8, .2, 1) both; }\n@keyframes kvc-in { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }\n.kvc .kvc-hub, .kvc .kvc-qrview { max-width: 448px; }\n.kvc .kvc-panel { position: relative; overflow: hidden; padding: 26px 22px 22px; border-radius: 24px; background: var(--kvc-surface); border: 1px solid var(--kvc-line); box-shadow: var(--kvc-shadow); }\n.kvc .kvc-panel-bar { position: absolute; inset: 0 0 auto 0; height: 6px; background: linear-gradient(90deg, var(--kvc-primary), var(--kvc-accent), var(--kvc-primary-2)); }\n\n/* Hub · perfil */\n.kvc .kvc-profile { display: flex; flex-direction: column; align-items: center; text-align: center; }\n.kvc .kvc-avatar { position: relative; margin-bottom: 16px; }\n.kvc .kvc-avatar-ring { width: 128px; height: 128px; border-radius: 50%; padding: 4px; box-shadow: var(--kvc-glow);\n  background: linear-gradient(45deg, var(--kvc-primary), var(--kvc-accent), var(--kvc-primary-2)); }\n.kvc .kvc-avatar-img, .kvc .kvc-avatar-ph { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; object-position: 50% 25%;\n  border: 2px solid var(--kvc-surface); background: #FFFFFF; }\n.kvc .kvc-avatar-ph { display: grid; place-items: center; font-size: 40px; font-weight: 800; color: var(--kvc-primary); }\n.kvc .kvc-verified { position: absolute; right: 6px; bottom: 4px; width: 26px; height: 26px; border-radius: 50%; display: grid; place-items: center; font-size: 12px;\n  color: var(--kvc-on); background: var(--kvc-primary); border: 2px solid var(--kvc-surface); box-shadow: 0 4px 10px -2px rgba(0, 0, 0, .25); }\n.kvc .kvc-name { margin: 0; font-size: 28px; line-height: 1.15; font-weight: 800; letter-spacing: -.02em; color: var(--kvc-text); }\n.kvc .kvc-role { display: flex; flex-direction: column; align-items: center; gap: 4px; margin-top: 8px; }\n.kvc .kvc-role .kvc-title { display: inline-flex; align-items: center; gap: 8px; padding: 4px 12px; border-radius: 999px; font-size: 12.5px;\n  background: var(--kvc-tint); border: 1px solid color-mix(in srgb, var(--kvc-primary) 22%, transparent); }\n.kvc .kvc-role .kvc-company { font-size: 13px; }\n.kvc .kvc-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--kvc-primary); animation: kvc-pulse 2s infinite; }\n@keyframes kvc-pulse { 50% { opacity: .45; } }\n.kvc .kvc-title { font-weight: 700; text-transform: uppercase; letter-spacing: .04em; color: var(--kvc-primary-2); }\n.kvc.kvc-dark .kvc-title { color: var(--kvc-accent); }\n.kvc .kvc-sep { color: var(--kvc-faint); }\n.kvc .kvc-company { font-weight: 600; color: var(--kvc-text-2); }\n.kvc .kvc-tagline { margin: 12px 0 0; max-width: 320px; font-size: 13px; color: var(--kvc-muted); line-height: 1.6; }\n.kvc .kvc-save { width: 100%; margin-top: 20px; display: flex; align-items: center; justify-content: center; gap: 12px; padding: 14px 18px; border-radius: 16px;\n  font-size: 14px; font-weight: 700; color: var(--kvc-on); background: linear-gradient(90deg, var(--kvc-primary), var(--kvc-primary-2)); box-shadow: var(--kvc-glow); transition: transform .15s, filter .2s; }\n.kvc .kvc-save:hover { filter: brightness(1.06); }\n.kvc .kvc-save:active { transform: scale(.98); }\n.kvc .kvc-save .kvc-i { font-size: 18px; }\n.kvc .kvc-bounce { animation: kvc-bounce 1.2s infinite; }\n@keyframes kvc-bounce { 0%, 100% { transform: translateY(-15%); animation-timing-function: cubic-bezier(.8, 0, 1, 1); } 50% { transform: none; animation-timing-function: cubic-bezier(0, 0, .2, 1); } }\n.kvc .kvc-save-chip { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: .06em; padding: 2px 8px; border-radius: 999px; background: rgba(255, 255, 255, .2); }\n.kvc .kvc-pills { width: 100%; margin-top: 12px; display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }\n.kvc .kvc-pills-2 { grid-template-columns: 1.4fr 1fr; }\n.kvc .kvc-pills-1 { grid-template-columns: 1fr; }\n.kvc .kvc-pills-2 .kvc-pill, .kvc .kvc-pills-1 .kvc-pill { flex-direction: row; justify-content: center; gap: 8px; padding: 12px 10px; font-size: 13px; }\n.kvc .kvc-pill-wa { font-weight: 700; }\n/* Logo de la marca en las esquinas (Hub: arriba-izquierda · QR: arriba-derecha) */\n.kvc .kvc-corner-logo { position: absolute; z-index: 2; top: 16px; display: block; padding: 6px 7px; border-radius: 12px; background: #FFFFFF; border: 1px solid var(--kvc-line); box-shadow: 0 4px 12px -6px rgba(0, 0, 0, .18); }\n.kvc .kvc-corner-logo img { height: 46px; width: auto; }\n.kvc .kvc-corner-tl { left: 16px; }\n.kvc .kvc-corner-tr { right: 16px; }\n.kvc .kvc-pill { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 10px 6px; border-radius: 12px; font-size: 11px; font-weight: 600;\n  background: var(--kvc-pill); border: 1px solid var(--kvc-line); color: var(--kvc-text-2); transition: background .2s, transform .15s; }\n.kvc .kvc-pill .kvc-i { font-size: 15px; color: var(--kvc-primary); transition: transform .2s; }\n.kvc .kvc-pill:hover .kvc-i { transform: scale(1.12); }\n.kvc .kvc-pill-wa { background: color-mix(in srgb, var(--kvc-wa) 9%, var(--kvc-surface)); border-color: color-mix(in srgb, var(--kvc-wa) 30%, transparent); color: color-mix(in srgb, var(--kvc-wa) 70%, var(--kvc-text)); }\n.kvc .kvc-pill-wa .kvc-i { color: var(--kvc-wa); font-size: 17px; }\n\n.kvc .kvc-divider { display: flex; align-items: center; gap: 12px; margin: 24px 0 14px; font-size: 10px; letter-spacing: .18em; text-transform: uppercase; color: var(--kvc-faint); font-weight: 600; }\n.kvc .kvc-divider::before, .kvc .kvc-divider::after { content: \"\"; flex: 1; height: 1px; background: var(--kvc-line); }\n\n/* Hub · canales */\n.kvc .kvc-c-whatsapp { --kvc-c: var(--kvc-wa); }\n.kvc .kvc-c-email { --kvc-c: var(--kvc-mail); }\n.kvc .kvc-c-linkedin { --kvc-c: var(--kvc-li); }\n.kvc .kvc-c-website { --kvc-c: var(--kvc-web); }\n.kvc .kvc-c-instagram { --kvc-c: var(--kvc-ig); }\n.kvc .kvc-c-maps { --kvc-c: var(--kvc-map); }\n.kvc .kvc-c-phone { --kvc-c: var(--kvc-tel); }\n.kvc .kvc-c-qr { --kvc-c: var(--kvc-primary); }\n.kvc .kvc-hlist { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; }\n.kvc .kvc-hl-txt small { font-variant-numeric: tabular-nums; letter-spacing: .01em; }\n.kvc .kvc-hl { display: flex; align-items: center; gap: 14px; padding: 13px 12px 13px 13px; border-radius: 16px; background: var(--kvc-tile); border: 1px solid var(--kvc-line);\n  transition: border-color .2s, background .2s, transform .15s; }\n.kvc .kvc-hl:hover { border-color: var(--kvc-c); background: color-mix(in srgb, var(--kvc-c) 6%, var(--kvc-tile)); }\n.kvc .kvc-hl:active { transform: scale(.99); }\n.kvc .kvc-hl-ic { width: 44px; height: 44px; border-radius: 12px; flex: none; display: grid; place-items: center; font-size: 20px; color: var(--kvc-c);\n  background: color-mix(in srgb, var(--kvc-c) 11%, transparent); box-shadow: 0 1px 2px rgba(0, 0, 0, .05); transition: all .2s; }\n.kvc .kvc-hl:hover .kvc-hl-ic { color: var(--kvc-on); background: var(--kvc-c); }\n.kvc .kvc-c-instagram:hover .kvc-hl-ic { background: linear-gradient(45deg, var(--kvc-ig-1), var(--kvc-ig)); }\n.kvc .kvc-hl-txt { display: flex; flex-direction: column; min-width: 0; flex: 1; }\n.kvc .kvc-hl-txt strong { display: flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 700; color: var(--kvc-text); transition: color .2s; }\n.kvc .kvc-hl:hover .kvc-hl-txt strong { color: var(--kvc-c); }\n.kvc .kvc-hl-txt small { font-size: 12px; color: var(--kvc-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-family: \"Space Grotesk\", \"Plus Jakarta Sans\", Inter, -apple-system, \"Segoe UI\", Roboto, sans-serif; }\n.kvc .kvc-c-maps .kvc-hl-txt small { font-family: inherit; }\n.kvc .kvc-hl-go { width: 32px; height: 32px; flex: none; display: grid; place-items: center; font-size: 14px; color: var(--kvc-faint); transition: transform .2s, color .2s; }\n.kvc .kvc-hl:hover .kvc-hl-go { color: var(--kvc-c); transform: translateX(3px); }\n.kvc .kvc-hl-main { border-color: color-mix(in srgb, var(--kvc-wa) 45%, transparent); background: color-mix(in srgb, var(--kvc-wa) 7%, var(--kvc-tile)); }\n.kvc .kvc-hl-main .kvc-hl-ic { color: var(--kvc-on); background: linear-gradient(135deg, var(--kvc-wa-brand), var(--kvc-wa)); }\n.kvc .kvc-chip-main { font-style: normal; font-size: 9px; font-weight: 800; text-transform: uppercase; letter-spacing: .08em; padding: 2px 7px; border-radius: 999px;\n  color: var(--kvc-on); background: var(--kvc-wa); }\n\n/* Hub · mini QR */\n.kvc .kvc-mini { margin-top: 22px; padding: 14px; border-radius: 16px; display: flex; align-items: center; gap: 13px;\n  background: linear-gradient(135deg, var(--kvc-tint), color-mix(in srgb, var(--kvc-soft) 60%, transparent)); border: 1px solid color-mix(in srgb, var(--kvc-primary) 20%, transparent); }\n.kvc .kvc-mini-qr { width: 58px; height: 58px; flex: none; padding: 4px; border-radius: 12px; background: #FFFFFF; border: 1px solid var(--kvc-line); box-shadow: 0 1px 3px rgba(0, 0, 0, .06); }\n.kvc .kvc-mini-txt { flex: 1; display: flex; flex-direction: column; min-width: 0; }\n.kvc .kvc-mini-txt strong { font-size: 12px; color: var(--kvc-text); }\n.kvc .kvc-mini-txt small { font-size: 11px; color: var(--kvc-muted); }\n.kvc .kvc-mini-btn { padding: 7px 12px; border-radius: 12px; font-size: 12px; font-weight: 700; color: var(--kvc-primary); background: var(--kvc-surface); border: 1px solid var(--kvc-line); box-shadow: 0 1px 3px rgba(0, 0, 0, .06); transition: transform .15s; }\n.kvc.kvc-dark .kvc-mini-btn { color: var(--kvc-accent); }\n.kvc .kvc-mini-btn:hover { transform: scale(1.05); }\n.kvc .kvc-powered { margin-top: 22px; text-align: center; font-size: 12px; color: var(--kvc-faint); display: grid; gap: 3px; }\n.kvc .kvc-powered strong { color: var(--kvc-primary); }\n.kvc.kvc-dark .kvc-powered strong { color: var(--kvc-accent); }\n.kvc .kvc-powered small { font-size: 10px; }\n.kvc .kvc-qr-slot svg { width: 100%; height: auto; display: block; }\n\n/* ── Tarjeta 3D ───────────────────────────────────────────────────────── */\n.kvc .kvc-cardview { max-width: 672px; display: flex; flex-direction: column; align-items: center; }\n.kvc .kvc-flipbar { width: 100%; max-width: 512px; display: flex; align-items: center; justify-content: space-between; margin: 0 0 16px; padding: 0 6px; font-size: 12px; color: var(--kvc-muted); font-weight: 500; }\n.kvc .kvc-flipbar > span { display: flex; align-items: center; gap: 6px; }\n.kvc .kvc-flipbar > span .kvc-i { color: var(--kvc-primary); }\n.kvc .kvc-btn-xs { display: flex; align-items: center; gap: 6px; padding: 5px 11px; border-radius: 9px; font-size: 12px; font-weight: 700; color: var(--kvc-on); background: var(--kvc-primary); }\n.kvc .kvc-scene { width: 100%; max-width: 576px; height: 340px; perspective: 1200px; cursor: pointer; user-select: none; }\n.kvc .kvc-c3d { position: relative; width: 100%; height: 100%; transform-style: preserve-3d; transition: transform .7s cubic-bezier(.2, .7, .2, 1); border-radius: 24px; }\n.kvc .kvc-c3d.kvc-flipped { transform: rotateY(180deg); }\n.kvc .kvc-face { position: absolute; inset: 0; border-radius: 24px; overflow: hidden; -webkit-backface-visibility: hidden; backface-visibility: hidden;\n  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, .3); }\n.kvc .kvc-front { display: flex; background: #FFFFFF; border: 1px solid #E2E8F0; color: #1E293B; }\n.kvc .kvc-front-side { width: 36%; flex: none; display: flex; flex-direction: column; align-items: center; justify-content: space-around; padding: 18px 12px;\n  background: var(--kvc-soft); border-right: 1px solid color-mix(in srgb, var(--kvc-soft) 80%, var(--kvc-primary)); }\n.kvc .kvc-front-avatar { width: 88px; height: 88px; border-radius: 50%; padding: 3px; background: linear-gradient(135deg, var(--kvc-primary), var(--kvc-accent)); box-shadow: 0 4px 10px -3px rgba(0, 0, 0, .25); }\n.kvc .kvc-front-avatar img { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; object-position: 50% 25%; background: #FFFFFF; }\n.kvc .kvc-front-logo { position: absolute; top: 14px; right: 14px; background: #FFFFFF; padding: 4px 5px; border-radius: 9px; box-shadow: 0 1px 4px rgba(0, 0, 0, .1); border: 1px solid #EEF2F7; }\n.kvc .kvc-front-logo img { height: 46px; width: auto; }\n.kvc .kvc-front-qr { display: flex; flex-direction: column; align-items: center; gap: 4px; }\n.kvc .kvc-front-qrbox { width: 112px; height: 112px; padding: 5px; border-radius: 12px; background: #FFFFFF; border: 1px solid color-mix(in srgb, var(--kvc-primary) 25%, #FFFFFF); }\n.kvc .kvc-front-qr > span { font-size: 8.5px; font-weight: 700; text-transform: uppercase; letter-spacing: .08em; color: var(--kvc-primary); font-family: \"Space Grotesk\", \"Plus Jakarta Sans\", Inter, -apple-system, \"Segoe UI\", Roboto, sans-serif; }\n.kvc .kvc-front-main { position: relative; flex: 1; min-width: 0; display: flex; flex-direction: column; justify-content: space-between; padding: 20px 20px 14px; }\n.kvc .kvc-front-head { padding-right: 52px; }\n.kvc .kvc-fr.kvc-c-whatsapp { --kvc-c: var(--kvc-wa); }\n.kvc .kvc-fr.kvc-c-whatsapp .kvc-fr-t { font-weight: 700; color: #0F7A55; }\n.kvc .kvc-front-name { margin: 0; font-size: 21px; font-weight: 900; letter-spacing: -.02em; color: var(--kvc-ink); line-height: 1.15; }\n.kvc .kvc-front-title { margin: 3px 0 0; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: .04em; color: var(--kvc-primary); }\n.kvc .kvc-front-co { margin: 0; font-size: 12px; font-weight: 500; color: #64748B; }\n.kvc .kvc-front-rule { width: 80px; height: 4px; border-radius: 9px; margin: 10px 0 4px; background: linear-gradient(90deg, var(--kvc-primary), var(--kvc-accent)); }\n.kvc .kvc-front-rows { display: grid; gap: 5px; }\n.kvc .kvc-fr { display: flex; align-items: center; gap: 9px; font-size: 11.5px; color: #334155; min-width: 0; }\n.kvc .kvc-fr-ic { width: 18px; flex: none; display: grid; place-items: center; font-size: 13px; color: var(--kvc-c); }\n.kvc .kvc-fr.kvc-c-email { --kvc-c: #C084FC; }\n.kvc .kvc-fr.kvc-c-website { --kvc-c: #0EA5E9; }\n.kvc .kvc-fr.kvc-c-linkedin { --kvc-c: #0A66C2; }\n.kvc .kvc-fr-t { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }\n.kvc .kvc-fr.kvc-c-phone .kvc-fr-t { font-weight: 600; color: #1E293B; }\n.kvc .kvc-fr:hover .kvc-fr-t { color: var(--kvc-c); text-decoration: underline; text-underline-offset: 2px; }\n.kvc .kvc-front-foot { margin-top: 8px; padding-top: 7px; border-top: 1px solid #F1F5F9; display: flex; justify-content: space-between; gap: 8px; font-size: 9.5px; color: #94A3B8; }\n.kvc .kvc-front-foot span { font-family: \"Space Grotesk\", \"Plus Jakarta Sans\", Inter, -apple-system, \"Segoe UI\", Roboto, sans-serif; }\n.kvc .kvc-front-foot strong { color: var(--kvc-primary-2); }\n.kvc .kvc-back { transform: rotateY(180deg); display: flex; flex-direction: column; justify-content: space-between; padding: 24px 26px; color: #FFFFFF;\n  background: linear-gradient(135deg, #080E1E, #0D1B2A, #040813); border: 1px solid color-mix(in srgb, var(--kvc-primary) 40%, transparent); }\n.kvc .kvc-back-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; }\n.kvc .kvc-chipset { display: flex; align-items: center; gap: 10px; color: #94A3B8; }\n.kvc .kvc-chip { width: 44px; height: 32px; border-radius: 6px; border: 1px solid #B45309;\n  background: linear-gradient(45deg, #D97706, #FCD34D, #F59E0B);\n  box-shadow: inset 0 0 0 4px rgba(251, 191, 36, .55), inset 22px 0 0 -21px rgba(180, 83, 9, .5), inset 0 16px 0 -15px rgba(180, 83, 9, .5); }\n.kvc .kvc-nfc { font-size: 18px; }\n.kvc .kvc-back-pass { display: flex; align-items: center; gap: 8px; font-size: 10px; letter-spacing: .14em; text-transform: uppercase; color: var(--kvc-accent); font-family: \"Space Grotesk\", \"Plus Jakarta Sans\", Inter, -apple-system, \"Segoe UI\", Roboto, sans-serif; }\n.kvc .kvc-live { width: 10px; height: 10px; border-radius: 50%; background: #34D399; box-shadow: 0 0 14px #34D399; }\n.kvc .kvc-back-mid { display: flex; flex-direction: column; align-items: center; text-align: center; gap: 8px; }\n.kvc .kvc-back-logo { background: #FFFFFF; padding: 10px 12px; border-radius: 16px; box-shadow: var(--kvc-glow); }\n.kvc .kvc-back-logo img { height: 74px; width: auto; }\n.kvc .kvc-back-mid p { margin: 0; max-width: 380px; font-size: 12px; color: #94A3B8; }\n.kvc .kvc-back-foot { display: flex; justify-content: space-between; align-items: center; padding-top: 12px; border-top: 1px solid #1E293B; font-size: 12px; color: #64748B; font-family: \"Space Grotesk\", \"Plus Jakarta Sans\", Inter, -apple-system, \"Segoe UI\", Roboto, sans-serif; }\n.kvc .kvc-back-foot > span:last-child { display: flex; gap: 16px; }\n.kvc .kvc-back-foot strong { color: var(--kvc-accent); }\n.kvc .kvc-back-foot em { font-style: normal; }\n.kvc .kvc-sheen { position: absolute; inset: 0; pointer-events: none; opacity: 0; transition: opacity .5s;\n  background: linear-gradient(115deg, transparent 20%, rgba(255, 255, 255, .25) 40%, rgba(0, 210, 255, .12) 50%, transparent 65%); background-size: 250% 250%; }\n.kvc .kvc-scene:hover .kvc-sheen { opacity: 1; animation: kvc-sheen 2.4s ease infinite; }\n@keyframes kvc-sheen { 0% { background-position: 100% 0; } 100% { background-position: -50% 0; } }\n.kvc .kvc-card-actions { margin-top: 24px; display: flex; flex-wrap: wrap; justify-content: center; gap: 12px; }\n\n/* Botones genéricos */\n.kvc .kvc-btn-s { display: inline-flex; align-items: center; justify-content: center; gap: 8px; padding: 11px 18px; border-radius: 12px; font-size: 12px; font-weight: 700;\n  background: var(--kvc-surface); border: 1px solid var(--kvc-line); color: var(--kvc-text-2); transition: background .2s, transform .15s; }\n.kvc .kvc-btn-s:hover { background: var(--kvc-pill); }\n.kvc .kvc-btn-s:active { transform: scale(.98); }\n.kvc .kvc-btn-s-primary { color: var(--kvc-on); background: var(--kvc-primary); border-color: transparent; box-shadow: var(--kvc-glow); }\n.kvc .kvc-btn-s-primary:hover { background: var(--kvc-primary-2); }\n\n/* ── Código QR ────────────────────────────────────────────────────────── */\n.kvc .kvc-panel-qr { text-align: center; padding: 28px 24px; }\n.kvc .kvc-kicker { display: inline-flex; align-items: center; gap: 7px; padding: 4px 12px; border-radius: 999px; font-size: 12px; font-weight: 700;\n  color: var(--kvc-primary-2); background: var(--kvc-tint); border: 1px solid color-mix(in srgb, var(--kvc-primary) 22%, transparent); }\n.kvc.kvc-dark .kvc-kicker { color: var(--kvc-accent); }\n.kvc .kvc-qr-title { margin: 12px 0 0; font-size: 24px; font-weight: 900; color: var(--kvc-text); }\n.kvc .kvc-qr-sub { margin: 4px 0 22px; font-size: 12px; color: var(--kvc-muted); }\n.kvc .kvc-qr-frame { display: inline-block; padding: 18px; border-radius: 24px; background: linear-gradient(45deg, var(--kvc-primary), var(--kvc-accent), var(--kvc-primary-2)); box-shadow: var(--kvc-glow); margin-bottom: 22px; }\n.kvc .kvc-qr-white { padding: 12px; border-radius: 16px; background: #FFFFFF; box-shadow: inset 0 2px 4px rgba(0, 0, 0, .06); }\n.kvc .kvc-qr-big { width: 220px; }\n.kvc .kvc-field { text-align: left; margin-bottom: 18px; }\n.kvc .kvc-field label { display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; font-size: 12px; font-weight: 700; color: var(--kvc-text-2); }\n.kvc .kvc-field label em { font-style: normal; font-size: 10px; color: var(--kvc-primary); font-family: \"Space Grotesk\", \"Plus Jakarta Sans\", Inter, -apple-system, \"Segoe UI\", Roboto, sans-serif; }\n.kvc .kvc-field small { display: block; margin-top: 5px; font-size: 10px; color: var(--kvc-faint); }\n.kvc .kvc-field-row { position: relative; }\n.kvc .kvc-input { width: 100%; padding: 10px 70px 10px 13px; border-radius: 12px; font-size: 12px; color: var(--kvc-text); background: var(--kvc-tile); border: 1px solid var(--kvc-line); outline: none; }\n.kvc .kvc-input:focus { box-shadow: 0 0 0 2px var(--kvc-primary); }\n.kvc .kvc-mono { font-family: \"Space Grotesk\", \"Plus Jakarta Sans\", Inter, -apple-system, \"Segoe UI\", Roboto, sans-serif; }\n.kvc .kvc-reset { position: absolute; right: 7px; top: 7px; padding: 4px 8px; border-radius: 6px; font-size: 10px; background: var(--kvc-line); color: var(--kvc-text-2); }\n.kvc .kvc-qr-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }\n.kvc .kvc-qr-actions .kvc-btn-s { padding: 13px 10px; }\n\n/* ── Pie ──────────────────────────────────────────────────────────────── */\n.kvc .kvc-foot { border-top: 1px solid var(--kvc-line); padding: 16px; font-size: 12px; color: var(--kvc-faint); }\n.kvc .kvc-foot-in { max-width: 896px; margin: 0 auto; display: flex; flex-direction: column; align-items: center; gap: 8px; text-align: center; }\n.kvc .kvc-foot-in p { margin: 0; }\n.kvc .kvc-foot-links { display: flex; align-items: center; gap: 12px; color: var(--kvc-muted); }\n.kvc .kvc-foot-links a:hover, .kvc .kvc-foot-links button:hover { color: var(--kvc-primary); }\n\n/* ── Modales y avisos ─────────────────────────────────────────────────── */\n.kvc .kvc-backdrop { position: fixed; inset: 0; z-index: 60; display: grid; place-items: center; padding: 16px; background: rgba(2, 6, 23, .55); -webkit-backdrop-filter: blur(4px); backdrop-filter: blur(4px); animation: kvc-fade .2s both; }\n.kvc.kvc-preview .kvc-backdrop { position: absolute; }\n@keyframes kvc-fade { from { opacity: 0; } }\n.kvc .kvc-modal { position: relative; width: 100%; max-width: 400px; max-height: 90vh; overflow: auto; padding: 24px 20px 20px; border-radius: 22px; background: var(--kvc-surface); border: 1px solid var(--kvc-line); box-shadow: var(--kvc-shadow); }\n.kvc .kvc-modal-x { position: absolute; right: 12px; top: 10px; width: 32px; height: 32px; border-radius: 10px; font-size: 22px; line-height: 1; color: var(--kvc-muted); }\n.kvc .kvc-modal-t { margin: 0 0 4px; font-size: 18px; font-weight: 800; color: var(--kvc-text); }\n.kvc .kvc-modal-s { margin: 0 0 16px; font-size: 12px; color: var(--kvc-muted); }\n.kvc .kvc-share-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 16px; }\n.kvc .kvc-share-opt { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 10px 4px; border-radius: 14px; font-size: 11px; font-weight: 600; background: var(--kvc-tile); border: 1px solid var(--kvc-line); color: var(--kvc-text-2); }\n.kvc .kvc-share-ic { width: 40px; height: 40px; border-radius: 12px; display: grid; place-items: center; font-size: 19px; color: var(--kvc-on); background: var(--kvc-c); }\n.kvc .kvc-copy { display: flex; gap: 8px; }\n.kvc .kvc-copy .kvc-input { padding-right: 12px; }\n.kvc .kvc-pre { margin: 12px 0 14px; padding: 12px; border-radius: 12px; max-height: 260px; overflow: auto; font-size: 11px; line-height: 1.5; white-space: pre-wrap; word-break: break-all;\n  background: var(--kvc-tile); border: 1px solid var(--kvc-line); color: var(--kvc-text-2); font-family: ui-monospace, \"SF Mono\", Menlo, monospace; }\n.kvc .kvc-modal-actions { display: flex; gap: 10px; }\n.kvc .kvc-toast { position: fixed; left: 50%; bottom: 24px; transform: translate(-50%, 40px); opacity: 0; pointer-events: none; z-index: 70;\n  max-width: calc(100% - 32px); padding: 12px 18px; border-radius: 12px; font-size: 12px; font-weight: 600; background: #0F172A; color: #FFFFFF; box-shadow: 0 20px 40px -10px rgba(0, 0, 0, .45); transition: all .3s; }\n.kvc .kvc-toast.kvc-on { opacity: 1; transform: translate(-50%, 0); }\n.kvc.kvc-preview .kvc-toast { position: absolute; }\n\n/* ── Ajustes por ancho ────────────────────────────────────────────────── */\n@container (min-width: 640px) {\n  .kvc .kvc-head-in { padding: 0 24px; }\n  .kvc .kvc-head-sub { display: block; }\n  .kvc .kvc-tab-t { display: inline; }\n  .kvc .kvc-tab { padding: 7px 12px; }\n  .kvc .kvc-body { padding: 40px 16px; align-items: center; }\n  .kvc .kvc-panel { padding: 28px; }\n  .kvc .kvc-name { font-size: 30px; }\n  .kvc .kvc-tagline { font-size: 14px; }\n  .kvc .kvc-scene { height: 350px; }\n  .kvc .kvc-front-side { width: 33.3%; padding: 20px; }\n  .kvc .kvc-front-avatar { width: 96px; height: 96px; }\n  .kvc .kvc-front-qrbox { width: 128px; height: 128px; }\n  .kvc .kvc-front-logo img { height: 56px; }\n  .kvc .kvc-front-head { padding-right: 64px; }\n  .kvc .kvc-front-main { padding: 26px 28px 16px; }\n  .kvc .kvc-front-name { font-size: 25px; }\n  .kvc .kvc-front-title { font-size: 14px; }\n  .kvc .kvc-fr { font-size: 13px; }\n  .kvc .kvc-foot-in { flex-direction: row; justify-content: space-between; text-align: left; }\n}\n@container (max-width: 400px) {\n  .kvc .kvc-scene { height: 300px; }\n  .kvc .kvc-front-side { padding: 12px 8px; }\n  .kvc .kvc-front-avatar { width: 68px; height: 68px; }\n  .kvc .kvc-front-logo img { height: 32px; }\n  .kvc .kvc-front-qrbox { width: 92px; height: 92px; }\n  .kvc .kvc-front-logo { top: 10px; right: 10px; padding: 3px; }\n  .kvc .kvc-front-logo img { height: 36px; }\n  .kvc .kvc-front-head { padding-right: 40px; }\n  .kvc .kvc-corner-logo img { height: 36px; }\n  .kvc .kvc-front-main { padding: 14px 12px 10px; }\n  .kvc .kvc-front-name { font-size: 17px; }\n  .kvc .kvc-front-title, .kvc .kvc-front-co { font-size: 10px; }\n  .kvc .kvc-fr { font-size: 10px; gap: 6px; }\n  .kvc .kvc-front-foot { font-size: 8px; }\n  .kvc .kvc-back { padding: 18px; }\n  .kvc .kvc-back-logo img { height: 56px; }\n  .kvc .kvc-head-logo { height: 36px; }\n  .kvc .kvc-head-word { display: none; }\n  .kvc .kvc-tab { padding: 7px 9px; }\n}\n@media (prefers-reduced-motion: reduce) {\n  .kvc .kvc-view, .kvc .kvc-dot, .kvc .kvc-bounce, .kvc .kvc-sheen { animation: none !important; }\n  .kvc .kvc-c3d { transition: none; }\n}\n@media print {\n  .kvc .kvc-head, .kvc .kvc-foot, .kvc .kvc-flipbar, .kvc .kvc-card-actions, .kvc .kvc-bg, .kvc .kvc-toast { display: none !important; }\n  .kvc { background: #FFFFFF; }\n}\n.kvc .kvc-head-co { font-size: 14px; font-weight: 800; color: var(--kvc-ink); white-space: nowrap; }\n@container (max-width: 400px) { .kvc .kvc-head-meta { display: none; } }\n.kvc .kvc-field small.kvc-field-err { color: var(--kvc-map); font-weight: 600; }\n.kvc .kvc-field small.kvc-field-err:empty { display: none; }\n.kvc .kvc-save > span:first-of-type { white-space: nowrap; }\n.kvc .kvc-save-chip { white-space: nowrap; }\n@container (max-width: 430px) { .kvc .kvc-save-chip { display: none; } .kvc .kvc-save { font-size: 14.5px; } }\n.kvc .kvc-dests { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 8px; }\n.kvc .kvc-dest { display: inline-flex; align-items: center; gap: 6px; padding: 6px 10px; border-radius: 999px; font-size: 11.5px; font-weight: 700;\n  color: var(--kvc-text-2); background: var(--kvc-tile); border: 1px solid var(--kvc-line); transition: all .15s; }\n.kvc .kvc-dest .kvc-i { font-size: 14px; color: var(--kvc-c); }\n.kvc .kvc-dest:hover { border-color: var(--kvc-c); }\n.kvc .kvc-dest.kvc-on { color: var(--kvc-on); background: var(--kvc-c); border-color: var(--kvc-c); }\n.kvc .kvc-dest.kvc-on .kvc-i { color: var(--kvc-on); }\n.kvc .kvc-field small.kvc-dest-hint { color: var(--kvc-primary); font-weight: 600; }\n.kvc.kvc-dark .kvc-field small.kvc-dest-hint { color: var(--kvc-accent); }\n.kvc .kvc-panel-qr { padding-top: 34px; }\n/* ── v1.2: idioma ── */\n.kvc .kvc-lang { width: auto; min-width: 36px; padding: 0 8px; font-size: 11.5px; font-weight: 800; letter-spacing: .06em; }\n/* ── v1.2: «Déjame tus datos» ── */\n.kvc .kvc-lead { margin-top: 4px; }\n.kvc .kvc-lead-intro { margin: -4px 0 12px; text-align: center; font-size: 12.5px; color: var(--kvc-muted); }\n.kvc .kvc-lead-form { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }\n.kvc .kvc-lead-f { display: grid; gap: 4px; min-width: 0; }\n.kvc .kvc-lead-f > span { font-size: 11px; font-weight: 700; color: var(--kvc-text-2); }\n.kvc .kvc-lead-wide, .kvc .kvc-lead-send, .kvc .kvc-lead-msg { grid-column: 1 / -1; }\n.kvc .kvc-lead-in { padding: 10px 12px; font-size: 14px; font-family: inherit; resize: vertical; }\n.kvc .kvc-hp { position: absolute; left: -9999px; width: 1px; height: 1px; opacity: 0; }\n.kvc .kvc-lead-send { display: flex; align-items: center; justify-content: center; gap: 10px; padding: 13px 16px; border-radius: 14px; font-size: 14px; font-weight: 700;\n  color: var(--kvc-on); background: linear-gradient(90deg, var(--kvc-primary), var(--kvc-primary-2)); box-shadow: var(--kvc-glow); }\n.kvc .kvc-lead-send .kvc-i { font-size: 17px; }\n.kvc .kvc-lead-send:disabled { opacity: .6; cursor: default; }\n.kvc .kvc-lead-wa { background: linear-gradient(135deg, var(--kvc-wa-brand), var(--kvc-wa)); box-shadow: 0 12px 24px -14px var(--kvc-wa); }\n.kvc .kvc-lead-msg { margin: 0; min-height: 1em; font-size: 12.5px; font-weight: 600; color: var(--kvc-muted); text-align: center; }\n.kvc .kvc-lead-msg:empty { display: none; }\n.kvc .kvc-lead-err { color: var(--kvc-map); }\n.kvc .kvc-lead-ok { color: var(--kvc-wa); }\n.kvc .kvc-lead-thanks { display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 18px; border-radius: 16px; text-align: center;\n  background: color-mix(in srgb, var(--kvc-wa) 8%, var(--kvc-tile)); border: 1px solid color-mix(in srgb, var(--kvc-wa) 35%, transparent); }\n.kvc .kvc-lead-thanks .kvc-lead-ok { width: 40px; height: 40px; border-radius: 50%; display: grid; place-items: center; font-size: 20px; color: var(--kvc-on); background: var(--kvc-wa); }\n@container (max-width: 400px) { .kvc .kvc-lead-form { grid-template-columns: 1fr; } }\n/* ── v1.3 ── */\n.kvc .kvc-lead-fallback { grid-column: 1 / -1; display: flex; align-items: center; justify-content: center; gap: 8px; padding: 10px 14px; border-radius: 12px; font-size: 13px; font-weight: 700;\n  color: var(--kvc-on); background: linear-gradient(135deg, var(--kvc-wa-brand), var(--kvc-wa)); }\n.kvc .kvc-home { display: grid; gap: 10px; margin-bottom: 14px; }\n.kvc .kvc-home-step { display: grid; gap: 2px; padding: 12px; border-radius: 12px; background: var(--kvc-tile); border: 1px solid var(--kvc-line); font-size: 13px; color: var(--kvc-text-2); }\n.kvc .kvc-home-step strong { color: var(--kvc-text); }\n/* ── v2.0: Wallet y NFC ── */\n.kvc .kvc-wallets { width: 100%; margin-top: 10px; display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px; }\n.kvc .kvc-wallet { display: flex; align-items: center; justify-content: center; gap: 10px; padding: 9px 12px; border-radius: 12px; color: #FFFFFF; background: #0B0B0C; border: 1px solid #2A2A2E; }\n.kvc .kvc-wallet .kvc-i { font-size: 20px; }\n.kvc .kvc-wallet span { display: flex; flex-direction: column; text-align: left; line-height: 1.1; }\n.kvc .kvc-wallet small { font-size: 10px; opacity: .8; }\n.kvc .kvc-wallet strong { font-size: 14px; }\n.kvc .kvc-nfc { display: grid; gap: 6px; justify-items: center; margin-bottom: 14px; }\n.kvc .kvc-nfc-msg { font-size: 11.5px; color: var(--kvc-muted); text-align: center; }\n.kvc .kvc-nfc-msg:empty { display: none; }\n/* ── v2.1: herramientas NFC ── */\n.kvc .kvc-nfcview { max-width: 448px; }\n.kvc .kvc-nfc-status { display: flex; align-items: center; justify-content: center; gap: 8px; margin: 0 0 14px; font-size: 13px; color: var(--kvc-text-2); }\n.kvc .kvc-nfc-ok { color: var(--kvc-wa); font-weight: 700; }\n.kvc .kvc-nfc-guide { text-align: left; margin-bottom: 14px; padding: 12px 14px; border-radius: 14px; background: var(--kvc-tile); border: 1px solid var(--kvc-line); font-size: 13px; color: var(--kvc-text-2); }\n.kvc .kvc-nfc-guide .kvc-nfc-status { justify-content: flex-start; margin-bottom: 6px; }\n.kvc .kvc-nfc-guide ol { margin: 0; padding-left: 18px; display: grid; gap: 4px; }\n.kvc .kvc-nfc-qr { width: 160px; margin: 8px auto 0; padding: 8px; border-radius: 12px; background: #FFFFFF; }\n.kvc .kvc-nfc-opts { display: grid; gap: 8px; margin-bottom: 8px; }\n.kvc .kvc-nfc-opt { display: flex; align-items: center; gap: 12px; padding: 10px 12px; border-radius: 14px; text-align: left; background: var(--kvc-tile); border: 1px solid var(--kvc-line); }\n.kvc .kvc-nfc-opt.kvc-on { border-color: var(--kvc-primary); box-shadow: 0 0 0 1px var(--kvc-primary); background: var(--kvc-tint); }\n.kvc .kvc-nfc-opt-ic { width: 38px; height: 38px; flex: none; border-radius: 11px; display: grid; place-items: center; font-size: 18px; color: var(--kvc-on); background: var(--kvc-c, var(--kvc-primary)); }\n.kvc .kvc-nfc-opt-t { display: flex; flex-direction: column; min-width: 0; }\n.kvc .kvc-nfc-opt-t strong { font-size: 14px; color: var(--kvc-text); }\n.kvc .kvc-nfc-opt-t small { font-size: 11.5px; color: var(--kvc-muted); }\n.kvc .kvc-nfc-size { margin: 0; font-size: 11.5px; font-weight: 600; color: var(--kvc-primary); }\n.kvc.kvc-dark .kvc-nfc-size { color: var(--kvc-accent); }\n.kvc .kvc-nfc-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }\n.kvc .kvc-nfc-actions .kvc-btn-s:only-child { grid-column: 1 / -1; }\n.kvc .kvc-nfc-lock.kvc-armed { color: var(--kvc-on); background: var(--kvc-map); border-color: var(--kvc-map); }\n.kvc .kvc-nfc-log { list-style: none; margin: 12px 0 0; padding: 0; display: grid; gap: 4px; text-align: left; font-size: 12px; }\n.kvc .kvc-nfc-log:empty { display: none; }\n.kvc .kvc-nfc-log li { display: flex; gap: 8px; padding: 6px 10px; border-radius: 10px; background: var(--kvc-tile); color: var(--kvc-text-2); }\n.kvc .kvc-nfc-log li span { color: var(--kvc-faint); font-variant-numeric: tabular-nums; }\n.kvc .kvc-nfc-log li.kvc-nfc-ok strong { color: var(--kvc-wa); }\n.kvc .kvc-nfc-log li.kvc-nfc-err strong { color: var(--kvc-map); }\n.kvc .kvc-nfc-log li.kvc-nfc-warn strong { color: #B45309; }\n.kvc .kvc-nfc-tip { margin: 14px 0 0; font-size: 11px; color: var(--kvc-faint); }\n/* ── v2.2: fondo de bloqueo, sticker y app Android ── */\n.kvc .kvc-lock { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 8px; margin-bottom: 14px; }\n.kvc .kvc-lock > span { width: 100%; font-size: 12px; font-weight: 700; color: var(--kvc-text-2); }\n.kvc .kvc-lock .kvc-btn-s { padding: 8px 14px; }\n.kvc .kvc-nfc-more { display: grid; gap: 6px; margin-top: 14px; padding: 12px 14px; border-radius: 14px; text-align: left; background: var(--kvc-tile); border: 1px solid var(--kvc-line); }\n.kvc .kvc-nfc-more strong { font-size: 13px; color: var(--kvc-text); }\n.kvc .kvc-nfc-more p { margin: 0 0 6px; font-size: 12.5px; color: var(--kvc-text-2); }\n/* ── v2.3: tu tarjeta en tu teléfono ── */\n.kvc .kvc-app-steps { display: grid; gap: 10px; margin-bottom: 14px; }\n.kvc .kvc-app-step { display: grid; grid-template-columns: 30px 1fr; gap: 10px; padding: 12px; border-radius: 14px; background: var(--kvc-tile); border: 1px solid var(--kvc-line); }\n.kvc .kvc-app-step > div { display: grid; gap: 6px; min-width: 0; }\n.kvc .kvc-app-step strong { font-size: 14px; color: var(--kvc-text); }\n.kvc .kvc-app-step small { font-size: 12px; color: var(--kvc-muted); }\n.kvc .kvc-app-n { width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; font-weight: 800; color: var(--kvc-on); background: var(--kvc-primary); }\n.kvc .kvc-app-hint { display: block; margin-top: 10px; font-size: 11.5px; color: var(--kvc-muted); }\n";
  /* Los estilos van ligados a la versión: KIMOS no recarga la página al
     actualizar una app, así que una hoja vieja en <head> se reemplaza. */
  function injectCss(doc, extraId, extraCss) {
    doc = doc || document;
    var put = function (id, css) {
      var s = doc.getElementById(id);
      if (s && s.getAttribute('data-v') === VERSION) return;
      if (!s) { s = doc.createElement('style'); s.id = id; (doc.head || doc.documentElement).appendChild(s); }
      s.setAttribute('data-v', VERSION);
      s.textContent = css;
    };
    put('kvc-card-css', CSS);
    if (extraId && extraCss) put(extraId, extraCss);
  }

  /* ── Página autónoma (para alojar en cualquier hosting) ─────────────── */
  function htmlEsc(s) { return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function standaloneHtml(profile, coreSrc, extra) {
    extra = extra || {};
    var p = normalize(profile);
    var json = JSON.stringify(p).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
    var title = p.name + ' · ' + p.title + (p.company ? ' · ' + p.company : '');
    var desc = 'Tarjeta digital de ' + p.name + '. WhatsApp, correo, LinkedIn, web e Instagram en un toque.';
    return '<!DOCTYPE html>\n<html lang="es">\n<head>\n<meta charset="utf-8">\n' +
      '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n' +
      '<title>' + htmlEsc(title) + '</title>\n' +
      '<meta name="description" content="' + htmlEsc(desc) + '">\n' +
      '<meta name="theme-color" content="' + p.theme.primary + '">\n' +
      '<meta property="og:type" content="profile">\n' +
      '<meta property="og:title" content="' + htmlEsc(title) + '">\n' +
      '<meta property="og:description" content="' + htmlEsc(desc) + '">\n' +
      (extra.ogImage ? '<meta property="og:image" content="' + htmlEsc(extra.ogImage) + '">\n' : '') +
      (extra.canonical ? '<link rel="canonical" href="' + htmlEsc(extra.canonical) + '">\n' : '') +
      (extra.icon ? '<link rel="icon" href="' + htmlEsc(extra.icon) + '">\n<link rel="apple-touch-icon" href="' + htmlEsc(extra.touchIcon || extra.icon) + '">\n' : '') +
      (extra.manifest ? '<link rel="manifest" href="' + htmlEsc(extra.manifest) + '">\n' : '') +
      '<meta name="apple-mobile-web-app-capable" content="yes">\n' +
      '<meta name="apple-mobile-web-app-title" content="' + htmlEsc(p.name.split(' ')[0] + ' · ' + (p.company || 'Tarjeta')) + '">\n' +
      '<style>html,body{margin:0;padding:0;background:#F8FAFC}#kvc-root{min-height:100vh;display:flex;flex-direction:column}#kvc-root>.kvc{flex:1}</style>\n' +
      '</head>\n<body>\n<div id="kvc-root"></div>\n<script>\n' + String(coreSrc).replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--') + '\n' +
      'KVC.injectCss();(function(){var P=' + json + ',O={qrUrl:' + JSON.stringify(extra.qrUrl || '') + '||undefined,' +
        'leadEndpoint:' + JSON.stringify(extra.leadEndpoint || '') + ',statsEndpoint:' + JSON.stringify(extra.statsEndpoint || '') + ',source:"sitio propio",androidApp:' + JSON.stringify(extra.androidApp || '') + ',appSetup:' + JSON.stringify(extra.androidApp ? { apk: extra.androidApp, card: extra.qrUrl || '', kimos: false } : null) + '};' +
        // kvc-config.json (opcional, junto al HTML): {"gateway":"…/api/public/app/{instancia}/submit/"}
        // conecta formulario y medición con la app sin regenerar la página.
        'function go(){KVC.mount(document.getElementById("kvc-root"),P,O);}' +
        (extra.configUrl ? 'var done=false,t=setTimeout(function(){if(!done){done=true;go();}},2500);' +
          'fetch(' + JSON.stringify(extra.configUrl) + ',{cache:"no-cache"}).then(function(r){return r.ok?r.json():{};}).catch(function(){return {};}).then(function(c){' +
          'if(done)return;done=true;clearTimeout(t);var g=String((c&&c.gateway)||"").trim();' +
          'if(g.slice(0,8)==="https://"&&/\\/submit\\/?$/.test(g)){if(g.charAt(g.length-1)!=="/")g+="/";O.leadEndpoint=g+"lead";O.statsEndpoint=g+"visita";}'+
          'go();});'
          : 'go();') +
        '})();\n' +
      '</script>\n</body>\n</html>\n';
  }

  return {
    VERSION: VERSION,
    DEFAULT_PROFILE: DEFAULT_PROFILE,
    EMPTY_PROFILE: EMPTY_PROFILE,
    PERSONAL_KEYS: PERSONAL_KEYS,
    teamMerge: teamMerge,
    walletApplePass: walletApplePass,
    walletGoogleObject: walletGoogleObject,
    shareImage: shareImage,
    lockscreenImage: lockscreenImage,
    vcardLite: vcardLite,
    localize: localize,
    tr: tr,
    normalize: normalize,
    links: links,
    channels: channels,
    vcard: vcard,
    qrMatrix: qrMatrix,
    h: h,
    icon: icon,
    checkQrUrl: checkQrUrl,
    stripTrack: stripTrack,
    withSrc: withSrc,
    qrSvg: qrSvg,
    qrPng: qrPng,
    saveVcf: saveVcf,
    mount: mount,
    injectCss: injectCss,
    standaloneHtml: standaloneHtml,
    resolveImg: resolveImg,
    slug: slug,
    download: download
  };
})();
