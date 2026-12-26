// Lumenmere — thin WebGL2 helpers (programs with uniform reflection, textures, framebuffers)
'use strict';
(function (LM) {
  // GLSL ES 3.00 -> 1.00 for the WebGL1 path (only what this game's shaders use)
  LM.toGL1 = function (src, stage, ext) {
    let s = src;
    s = s.replace(/^\s*precision \w+ sampler2D;\s*$/m, '');
    if (stage === 'fs') {
      s = s.replace(/layout\s*\(\s*location\s*=\s*(\d)\s*\)\s*out\s+vec4\s+(\w+)\s*;/g, (m, loc, name) => loc === '0' ? '#define ' + name + ' gl_FragColor\n' : 'vec4 ' + name + ';');
      s = s.replace(/(^|\n)\s*out\s+vec4\s+(\w+)\s*;/g, (m, pre, name) => pre + '#define ' + name + ' gl_FragColor\n');
      s = s.replace(/(^|[;\n])(\s*)in\s+(?=(?:highp |mediump |lowp )?(?:vec|float|int|mat|ivec))/g, '$1$2varying ');
      s = s.replace(/\btextureLod\s*\(/g, ext.lod ? 'texture2DLodEXT(' : 'texLod0(');
    } else {
      s = s.replace(/(^|[;\n])(\s*)in\s+(?=(?:highp |mediump |lowp )?(?:vec|float|int|mat|ivec))/g, '$1$2attribute ');
      s = s.replace(/(^|[;\n])(\s*)out\s+(?=(?:highp |mediump |lowp )?(?:vec|float|int|mat|ivec))/g, '$1$2varying ');
      s = s.replace(/\btextureLod\s*\(/g, 'texture2DLod(');
    }
    s = s.replace(/\btexture\s*\(/g, 'texture2D(');
    return s;
  };

  class GLX {
    constructor(gl) {
      this.gl = gl;
      this.gl1 = !(window.WebGL2RenderingContext && gl instanceof window.WebGL2RenderingContext);
      if (this.gl1) this.adaptGL1(gl);
      this.floatRT = !this.gl1 && !!gl.getExtension('EXT_color_buffer_float');
      this.floatLinear = !!gl.getExtension('OES_texture_float_linear');
      this.aniso = gl.getExtension('EXT_texture_filter_anisotropic');
      const fs = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
      this.highp = fs && fs.precision > 0;
      this.programs = [];
      // full-screen triangle
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      this.fsMesh = { vb: b, attrs: [{ loc: 0, size: 2, stride: 8, off: 0 }], count: 3, instBuf: null };
      if (!this.gl1) {
        this.fsMesh.vao = gl.createVertexArray();
        gl.bindVertexArray(this.fsMesh.vao);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        gl.bindVertexArray(null);
      }
    }

    // WebGL1: instancing through ANGLE_instanced_arrays, no VAOs (attributes are bound per draw)
    adaptGL1(gl) {
      const inst = gl.getExtension('ANGLE_instanced_arrays');
      if (!inst) throw new Error('ANGLE_instanced_arrays missing');
      this.inst = inst;
      this.ext = {
        deriv: !!gl.getExtension('OES_standard_derivatives'),
        lod: !!gl.getExtension('EXT_shader_texture_lod'),
        uint: !!gl.getExtension('OES_element_index_uint'),
        hf: gl.getExtension('OES_texture_half_float'),
        hfl: !!gl.getExtension('OES_texture_half_float_linear'),
        cbhf: !!gl.getExtension('EXT_color_buffer_half_float'),
      };
      this.maxAttr = gl.getParameter(gl.MAX_VERTEX_ATTRIBS);
    }

    bindMesh(m) {
      const gl = this.gl;
      if (!this.gl1) { gl.bindVertexArray(m.vao); return; }
      const used = new Set();
      gl.bindBuffer(gl.ARRAY_BUFFER, m.vb);
      for (const a of m.attrs) { gl.enableVertexAttribArray(a.loc); gl.vertexAttribPointer(a.loc, a.size, gl.FLOAT, false, a.stride, a.off); this.inst.vertexAttribDivisorANGLE(a.loc, 0); used.add(a.loc); }
      if (m.instBuf) {
        gl.bindBuffer(gl.ARRAY_BUFFER, m.instBuf);
        for (const a of m.iattrs) { gl.enableVertexAttribArray(a.loc); gl.vertexAttribPointer(a.loc, a.size, gl.FLOAT, false, a.stride, a.off); this.inst.vertexAttribDivisorANGLE(a.loc, 1); used.add(a.loc); }
      }
      for (let l = 0; l < Math.min(8, this.maxAttr); l++) if (!used.has(l)) { gl.disableVertexAttribArray(l); this.inst.vertexAttribDivisorANGLE(l, 0); }
      if (m.ib) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib);
    }

    compile(type, src, name) {
      const gl = this.gl, s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(s);
        const lines = src.split('\n').map((l, i) => (i + 1) + ': ' + l).join('\n');
        console.error('Shader compile error [' + name + ']\n' + log + '\n' + lines);
        throw new Error('Shader ' + name + ': ' + log);
      }
      return s;
    }

    program(name, vs, fs, defines, attribs) {
      const gl = this.gl;
      const P = this.highp ? 'highp' : 'mediump';
      let v, f;
      if (this.gl1) {
        const x = this.ext;
        const defs = (defines || []).concat(['GL1 1']).map(d => '#define ' + d + '\n').join('');
        const vhead = 'precision ' + P + ' float;\nprecision ' + P + ' int;\n' + defs;
        const fhead = (x.deriv ? '#extension GL_OES_standard_derivatives : enable\n' : '') + (x.lod ? '#extension GL_EXT_shader_texture_lod : enable\n' : '') +
          'precision ' + P + ' float;\nprecision ' + P + ' int;\n' + defs + (x.deriv ? '' : '#define fwidth(x) (abs(x)*0.0 + 0.002)\n') +
          (x.lod ? '' : '#define texLod0(s, c, l) texture2D(s, c)\n');
        v = this.compile(gl.VERTEX_SHADER, vhead + LM.toGL1(LM.SH.common + '\n' + vs, 'vs', x), name + '.vs');
        f = this.compile(gl.FRAGMENT_SHADER, fhead + LM.toGL1(LM.SH.common + '\n' + LM.SH.fragLib + '\n' + fs, 'fs', x), name + '.fs');
      } else {
        const head = '#version 300 es\nprecision ' + P + ' float;\nprecision ' + P + ' int;\nprecision ' + P + ' sampler2D;\n' +
          (defines || []).map(d => '#define ' + d + '\n').join('') + LM.SH.common + '\n';
        v = this.compile(gl.VERTEX_SHADER, head + vs, name + '.vs');
        f = this.compile(gl.FRAGMENT_SHADER, head + LM.SH.fragLib + '\n' + fs, name + '.fs');
      }
      const p = gl.createProgram();
      gl.attachShader(p, v); gl.attachShader(p, f);
      if (attribs) attribs.forEach((a, i) => gl.bindAttribLocation(p, i, a));
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        throw new Error('Link ' + name + ': ' + gl.getProgramInfoLog(p));
      }
      const prog = { name, p, u: {}, unit: 0 };
      const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) {
        const info = gl.getActiveUniform(p, i);
        let un = info.name.replace(/\[0\]$/, '');
        const u = { loc: gl.getUniformLocation(p, info.name), type: info.type, size: info.size };
        if (info.type === gl.SAMPLER_2D || (!this.gl1 && (info.type === gl.SAMPLER_2D_SHADOW || info.type === gl.SAMPLER_3D))) {
          u.unit = prog.unit++;
          gl.useProgram(p); gl.uniform1i(u.loc, u.unit);
        }
        prog.u[un] = u;
      }
      this.programs.push(prog);
      return prog;
    }

    use(prog) { this.gl.useProgram(prog.p); this.cur = prog; return this; }

    // set uniform on current program; silently ignores names the compiler optimised out
    set(name, val) {
      const gl = this.gl, u = this.cur.u[name];
      if (!u) return this;
      switch (u.type) {
        case gl.FLOAT: if (u.size > 1) gl.uniform1fv(u.loc, val); else gl.uniform1f(u.loc, val); break;
        case gl.FLOAT_VEC2: gl.uniform2fv(u.loc, val); break;
        case gl.FLOAT_VEC3: gl.uniform3fv(u.loc, val); break;
        case gl.FLOAT_VEC4: gl.uniform4fv(u.loc, val); break;
        case gl.FLOAT_MAT4: gl.uniformMatrix4fv(u.loc, false, val); break;
        case gl.FLOAT_MAT3: gl.uniformMatrix3fv(u.loc, false, val); break;
        case gl.INT: case gl.BOOL: gl.uniform1i(u.loc, val); break;
        default:
          if (u.unit === undefined) break;
          if (!(val instanceof WebGLTexture)) { console.warn('not a texture for', name, 'in', this.cur.name); break; }
          gl.activeTexture(gl.TEXTURE0 + u.unit);
          gl.bindTexture(gl.TEXTURE_2D, val);
          break;
      }
      return this;
    }

    setAll(obj) { for (const k in obj) this.set(k, obj[k]); return this; }

    texture(w, h, opt) {
      const gl = this.gl;
      opt = opt || {};
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      let internal = opt.internal || gl.RGBA8, format = opt.format || gl.RGBA, type = opt.type || gl.UNSIGNED_BYTE;
      if (this.gl1) { internal = format; }
      gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, opt.data || null);
      const filt = opt.filter || gl.LINEAR;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, opt.mip ? gl.LINEAR_MIPMAP_LINEAR : filt);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filt);
      const wrap = opt.wrap || gl.CLAMP_TO_EDGE;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, opt.wrapS || wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
      if (opt.compare && !this.gl1) {
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
      }
      if (opt.mip) {
        gl.generateMipmap(gl.TEXTURE_2D);
        if (this.aniso) gl.texParameterf(gl.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      }
      t.w = w; t.h = h;
      return t;
    }

    // HDR colour format: half float when renderable, else RGBA8 (shaders then encode with ENC_SCALE)
    hdrOpts(filter) {
      const gl = this.gl;
      if (this.gl1) {
        if (this.hf1 === undefined) this.hf1 = this.testHalfRT();
        return this.hf1 ? { format: gl.RGBA, type: this.ext.hf.HALF_FLOAT_OES, filter: this.ext.hfl ? (filter || gl.LINEAR) : gl.NEAREST } : { format: gl.RGBA, type: gl.UNSIGNED_BYTE, filter: filter || gl.LINEAR };
      }
      return this.floatRT ? { internal: gl.RGBA16F, format: gl.RGBA, type: gl.HALF_FLOAT, filter: filter || gl.LINEAR }
        : { internal: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE, filter: filter || gl.LINEAR };
    }

    testHalfRT() {
      const gl = this.gl;
      if (!this.ext.hf) return false;
      try {
        const t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 4, 4, 0, gl.RGBA, this.ext.hf.HALF_FLOAT_OES, null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        const fb = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
        const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.deleteFramebuffer(fb); gl.deleteTexture(t);
        return ok;
      } catch (e) { return false; }
    }

    // colors: array of texture option objects (or existing textures); depth: 'tex' | 'rb' | texture | null
    fbo(w, h, colors, depth) {
      const gl = this.gl, fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      const out = { fb, w, h, colors: [], depth: null };
      (colors || []).forEach((c, i) => {
        const t = (c instanceof WebGLTexture) ? c : this.texture(w, h, c);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0);
        out.colors.push(t);
      });
      if (!this.gl1) gl.drawBuffers(out.colors.length ? out.colors.map((_, i) => gl.COLOR_ATTACHMENT0 + i) : [gl.NONE]);
      if (depth === 'tex' || depth === 'shadow') {
        const t = this.texture(w, h, { internal: gl.DEPTH_COMPONENT24, format: gl.DEPTH_COMPONENT, type: gl.UNSIGNED_INT,
          filter: depth === 'shadow' ? gl.LINEAR : gl.NEAREST, compare: depth === 'shadow' });
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0);
        out.depth = t;
      } else if (depth === 'rb') {
        const rb = gl.createRenderbuffer();
        gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
        gl.renderbufferStorage(gl.RENDERBUFFER, this.gl1 ? gl.DEPTH_COMPONENT16 : gl.DEPTH_COMPONENT24, w, h);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
        out.rb = rb;
      } else if (depth instanceof WebGLTexture) {
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
        out.depth = depth; out.sharedDepth = true;
      }
      const st = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if (st !== gl.FRAMEBUFFER_COMPLETE) { out.incomplete = st; }
      return out;
    }

    freeFBO(f) {
      if (!f) return;
      const gl = this.gl;
      f.colors.forEach(t => gl.deleteTexture(t));
      if (f.depth && !f.sharedDepth) gl.deleteTexture(f.depth);
      if (f.rb) gl.deleteRenderbuffer(f.rb);
      gl.deleteFramebuffer(f.fb);
    }

    bind(f) {
      const gl = this.gl;
      if (f) { gl.bindFramebuffer(gl.FRAMEBUFFER, f.fb); gl.viewport(0, 0, f.w, f.h); }
      else { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight); }
    }

    fullscreen() {
      const gl = this.gl;
      this.bindMesh(this.fsMesh);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    // mesh with interleaved static attributes + optional dynamic instance buffer
    // layout: [{name,size}] ; instLayout same for per-instance data
    mesh(data, layout, indices, instLayout) {
      const gl = this.gl;
      const vb = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vb);
      if (!(data instanceof Float32Array)) data = new Float32Array(data);   // plain arrays are not valid buffer data
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      const stride = layout.reduce((s, a) => s + a.size, 0) * 4;
      let off = 0, loc = 0;
      const attrs = [], iattrs = [];
      layout.forEach(a => { attrs.push({ loc: loc++, size: a.size, stride, off }); off += a.size * 4; });
      const nv = data.length / (stride / 4);
      const m = { vb, attrs, iattrs, count: indices ? indices.length : nv, indexed: !!indices, instCount: 0 };
      if (indices) {
        const big = nv > 65535;
        if (big && this.gl1 && !this.ext.uint) throw new Error('mesh too large for 16-bit indices');
        m.ib = gl.createBuffer();
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, big ? new Uint32Array(indices) : new Uint16Array(indices), gl.STATIC_DRAW);
        m.itype = big ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
      }
      if (instLayout) {
        m.instBuf = gl.createBuffer();
        const istride = instLayout.reduce((s, a) => s + a.size, 0) * 4;
        let ioff = 0;
        instLayout.forEach(a => { iattrs.push({ loc: loc++, size: a.size, stride: istride, off: ioff }); ioff += a.size * 4; });
        m.instFloats = istride / 4; m.instCap = 0;
      }
      if (!this.gl1) {
        m.vao = gl.createVertexArray();
        gl.bindVertexArray(m.vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, vb);
        for (const a of attrs) { gl.enableVertexAttribArray(a.loc); gl.vertexAttribPointer(a.loc, a.size, gl.FLOAT, false, a.stride, a.off); }
        if (m.instBuf) {
          gl.bindBuffer(gl.ARRAY_BUFFER, m.instBuf);
          for (const a of iattrs) { gl.enableVertexAttribArray(a.loc); gl.vertexAttribPointer(a.loc, a.size, gl.FLOAT, false, a.stride, a.off); gl.vertexAttribDivisor(a.loc, 1); }
        }
        if (m.ib) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib);
        gl.bindVertexArray(null);
      }
      return m;
    }

    freeMesh(m) {
      const gl = this.gl;
      if (m.vao) gl.deleteVertexArray(m.vao);
      gl.deleteBuffer(m.vb);
      if (m.ib) gl.deleteBuffer(m.ib);
      if (m.instBuf) gl.deleteBuffer(m.instBuf);
    }

    setInstances(m, arr, count) {
      const gl = this.gl;
      if (!this.gl1) gl.bindVertexArray(null);
      gl.bindBuffer(gl.ARRAY_BUFFER, m.instBuf);
      const need = count * m.instFloats;
      if (need > m.instCap) {
        m.instCap = Math.max(need, (m.instCap * 1.5) | 0, 64 * m.instFloats);
        gl.bufferData(gl.ARRAY_BUFFER, m.instCap * 4, gl.DYNAMIC_DRAW);
      }
      if (need) gl.bufferSubData(gl.ARRAY_BUFFER, 0, arr.subarray(0, need));
      m.instCount = count;
    }

    draw(m, inst) {
      const gl = this.gl;
      const n = m.instBuf ? (inst === undefined ? m.instCount : inst) : 0;
      if (m.instBuf && !n) return;
      this.bindMesh(m);
      if (m.instBuf) {
        if (this.gl1) {
          if (m.indexed) this.inst.drawElementsInstancedANGLE(gl.TRIANGLES, m.count, m.itype, 0, n);
          else this.inst.drawArraysInstancedANGLE(gl.TRIANGLES, 0, m.count, n);
        } else if (m.indexed) gl.drawElementsInstanced(gl.TRIANGLES, m.count, m.itype, 0, n);
        else gl.drawArraysInstanced(gl.TRIANGLES, 0, m.count, n);
      } else if (m.indexed) gl.drawElements(gl.TRIANGLES, m.count, m.itype, 0);
      else gl.drawArrays(gl.TRIANGLES, 0, m.count);
    }
  }
  LM.GLX = GLX;
})(window.LM);
