/* Small ES3 JSON codec, local to the ALPHABETO host namespace.
   Does not use eval and does not replace Illustrator's global JSON object. */
var AlphaJSON = (function () {
  function quote(s) {
    return '"' + String(s).replace(/["\\\x00-\x1f\u2028\u2029]/g, function(c) {
      var escapes={'"':'\\"','\\':'\\\\','\b':'\\b','\f':'\\f','\n':'\\n','\r':'\\r','\t':'\\t'};
      return escapes[c] || '\\u' + ('0000'+c.charCodeAt(0).toString(16)).slice(-4);
    }) + '"';
  }
  function stringify(value) {
    var stack=[];
    function write(v,depth) {
      if(depth>100)throw Error('JSON muito profundo.');
      if(v===null)return 'null';
      var type=typeof v,i,out=[],key;
      if(type==='string')return quote(v);
      if(type==='boolean')return v?'true':'false';
      if(type==='number')return isFinite(v)?String(v):'null';
      if(type!=='object')return undefined;
      for(i=0;i<stack.length;i++)if(stack[i]===v)throw Error('JSON circular.');
      stack.push(v);
      if(Object.prototype.toString.call(v)==='[object Array]'){
        for(i=0;i<v.length;i++){var part=write(v[i],depth+1);out.push(part===undefined?'null':part);}
        stack.pop();return '['+out.join(',')+']';
      }
      for(key in v)if(Object.prototype.hasOwnProperty.call(v,key)){
        var item=write(v[key],depth+1);if(item!==undefined)out.push(quote(key)+':'+item);
      }
      stack.pop();return '{'+out.join(',')+'}';
    }
    return write(value,0);
  }
  function parse(text) {
    text=String(text).replace(/^\uFEFF/,'');var at=0;
    function fail(){throw Error('JSON inv\u00e1lido na posi\u00e7\u00e3o '+at+'.');}
    function ws(){while(at<text.length && /[ \t\r\n]/.test(text.charAt(at)))at++;}
    function string(){
      if(text.charAt(at++)!=='"')fail();var s='';
      while(at<text.length){var c=text.charAt(at++);if(c==='"')return s;
        if(c==='\\'){c=text.charAt(at++);var e={'"':'"','\\':'\\','/':'/','b':'\b','f':'\f','n':'\n','r':'\r','t':'\t'};
          if(c==='u'){var h=text.substr(at,4);if(!/^[0-9a-fA-F]{4}$/.test(h))fail();s+=String.fromCharCode(parseInt(h,16));at+=4;}
          else if(Object.prototype.hasOwnProperty.call(e,c))s+=e[c];else fail();
        }else{if(c.charCodeAt(0)<32)fail();s+=c;}
      }fail();
    }
    function value(depth){
      if(depth>100)throw Error('JSON muito profundo.');ws();var c=text.charAt(at),a,o,k;
      if(c==='"')return string();
      if(c==='['){at++;a=[];ws();if(text.charAt(at)===']'){at++;return a;}
        while(true){a.push(value(depth+1));ws();c=text.charAt(at++);if(c===']')return a;if(c!==',')fail();}
      }
      if(c==='{'){at++;o={};ws();if(text.charAt(at)==='}'){at++;return o;}
        while(true){ws();k=string();ws();if(text.charAt(at++)!==':')fail();
          if(k==='__proto__'||k==='constructor'||k==='prototype')throw Error('Chave JSON reservada.');
          o[k]=value(depth+1);ws();c=text.charAt(at++);if(c==='}')return o;if(c!==',')fail();}
      }
      var rest=text.substr(at),m=/^-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?/.exec(rest);
      if(m){at+=m[0].length;var n=Number(m[0]);if(!isFinite(n))fail();return n;}
      if(rest.substr(0,4)==='true'){at+=4;return true;}
      if(rest.substr(0,5)==='false'){at+=5;return false;}
      if(rest.substr(0,4)==='null'){at+=4;return null;}fail();
    }
    var result=value(0);ws();if(at!==text.length)fail();return result;
  }
  return {parse:parse,stringify:stringify};
}());
