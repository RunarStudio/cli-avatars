// La pila de «Deshacer»: una lista normal que avisa cuando entra o sale algo. avisa(entrada, si entra)
export class Pila extends Array{
  static get[Symbol.species](){return Array}
  avisa(){}
  push(u){const n=super.push(u);this.avisa(u,true);return n}
  pop(){const u=super.pop();if(u)this.avisa(u,false);return u}
}
