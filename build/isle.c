// How Kalani, the green island, came about: a drowned volcano (isle.py says what rises where) worn down by rain, rivers and falling rock. Packed into assets/isle.txt by isle.py
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#define N 385
#define M (N*N)
#define DX 4.0f
static float h[M],U[M],A[M],rl[M];static unsigned char fix[M],seen[M];static int rec[M],st[M],ns;
static unsigned rs=777;static float rnd(){rs=rs*1664525u+1013904223u;return (rs>>8)/16777216.f;}
static int OX[8]={1,1,0,-1,-1,-1,0,1},OY[8]={0,1,1,1,0,-1,-1,-1};
typedef struct{float h;int i;}Q;static Q q[M*2];static int qn;
static void push(float a,int i){int k=qn++;while(k&&q[(k-1)/2].h>a){q[k]=q[(k-1)/2];k=(k-1)/2;}q[k].h=a;q[k].i=i;}
static Q pop(){Q r=q[0],l=q[--qn];int k=0;for(;;){int c=2*k+1;if(c>=qn)break;if(c+1<qn&&q[c+1].h<q[c].h)c++;if(q[c].h>=l.h)break;q[k]=q[c];k=c;}q[k]=l;return r;}
static void flood(){memset(seen,0,M);qn=0;ns=0;for(int i=0;i<M;i++)if(fix[i]){rec[i]=i;seen[i]=1;st[ns++]=i;int x=i%N,y=i/N;for(int d=0;d<8;d++){int X=x+OX[d],Y=y+OY[d];if(X<0||Y<0||X>=N||Y>=N)continue;if(!fix[Y*N+X]){push(h[i],i);break;}}}
 while(qn){Q p=pop();int i=p.i,x=i%N,y=i/N;for(int d=0;d<8;d++){int X=x+OX[d],Y=y+OY[d];if(X<0||Y<0||X>=N||Y>=N)continue;int j=Y*N+X;if(seen[j])continue;seen[j]=1;if(h[j]<=p.h)h[j]=p.h+1e-3f+rnd()*1e-3f;push(h[j],j);st[ns++]=j;}}
 for(int k=0;k<ns;k++){int i=st[k];if(fix[i])continue;int x=i%N,y=i/N;float b=0;int r=i;for(int d=0;d<8;d++){int X=x+OX[d],Y=y+OY[d];if(X<0||Y<0||X>=N||Y>=N)continue;int j=Y*N+X;float L=(d&1)?1.41421f*DX:DX,s=(h[i]-h[j])/L*(.85f+.3f*rnd());if(s>b){b=s;r=j;rl[i]=L;}}rec[i]=r;}}
int main(int c,char**v){FILE*f=fopen(v[1],"rb");if(fread(h,4,M,f)!=M)return 1;if(fread(U,4,M,f)!=M)return 1;fclose(f);int it=atoi(v[3]);float K=atof(v[4]),kd=atof(v[5]),mm=atof(v[6]),tl=atof(v[7]);
 for(int i=0;i<M;i++){int x=i%N,y=i/N;fix[i]=h[i]<0||x==0||y==0||x==N-1||y==N-1;if(!fix[i])h[i]+=rnd()*2;}
 static float g[M];for(int t=0;t<it;t++){flood();for(int i=0;i<M;i++)A[i]=DX*DX;for(int k=ns-1;k>=0;k--){int i=st[k];if(rec[i]!=i)A[rec[i]]+=A[i];}
  for(int k=0;k<ns;k++){int i=st[k];if(fix[i])continue;float F=K*powf(A[i],mm)/rl[i];if(rec[i]!=i)h[i]=(h[i]+U[i]+F*h[rec[i]])/(1+F);}
  memcpy(g,h,sizeof h);for(int y=1;y<N-1;y++)for(int x=1;x<N-1;x++){int i=y*N+x;if(fix[i])continue;float s=0;for(int d=0;d<8;d++){int j=(y+OY[d])*N+x+OX[d];float L=(d&1)?1.41421f*DX:DX,w=(d&1)?.5f:1.f,D=g[j]-g[i];s+=w*D*kd;float m=tl*L;if(D>m)s+=(D-m)*.10f;else if(D<-m)s+=(D+m)*.10f;}h[i]+=s;}}
 float mx=0;for(int i=0;i<M;i++)if(h[i]>mx)mx=h[i];fprintf(stderr,"max %.0f\n",mx);f=fopen(v[2],"wb");fwrite(h,4,M,f);fwrite(A,4,M,f);fclose(f);return 0;}
