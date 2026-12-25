// How the mountains came about: see peaks.mjs (what rises where), this file (rain, rivers and falling rock wear it down) and peaks.py (packs the result into assets/peaks.txt)
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#define N 769
#define M (N*N)
#define DX 8.0f
static float in[M*2],h[M],h0[M],U[M],A[M],tal[M];static unsigned char fix[M];static int rec[M],st[M],ns,dl[M+1],don[M];static float rl[M];
static unsigned rs=12345;static float rnd(){rs=rs*1664525u+1013904223u;return (rs>>8)/16777216.f;}
static int OX[8]={1,1,0,-1,-1,-1,0,1},OY[8]={0,1,1,1,0,-1,-1,-1};
// priority flood so that every basin drains
typedef struct{float h;int i;}Q;static Q q[M*2];static int qn;static void push(float a,int i){int k=qn++;while(k&&q[(k-1)/2].h>a){q[k]=q[(k-1)/2];k=(k-1)/2;}q[k].h=a;q[k].i=i;}static Q pop(){Q r=q[0],l=q[--qn];int k=0;for(;;){int c=2*k+1;if(c>=qn)break;if(c+1<qn&&q[c+1].h<q[c].h)c++;if(q[c].h>=l.h)break;q[k]=q[c];k=c;}q[k]=l;return r;}
static unsigned char seen[M];
static void flood(){memset(seen,0,M);qn=0;ns=0;for(int i=0;i<M;i++)if(fix[i]){rec[i]=i;seen[i]=1;st[ns++]=i;int x=i%N,y=i/N;for(int d=0;d<8;d++){int X=x+OX[d],Y=y+OY[d];if(X<0||Y<0||X>=N||Y>=N)continue;if(!fix[Y*N+X]){push(h[i],i);break;}}}
 while(qn){Q p=pop();int i=p.i,x=i%N,y=i/N;for(int d=0;d<8;d++){int X=x+OX[d],Y=y+OY[d];if(X<0||Y<0||X>=N||Y>=N)continue;int j=Y*N+X;if(seen[j])continue;seen[j]=1;if(h[j]<=p.h)h[j]=p.h+1e-3f+rnd()*1e-3f;push(h[j],j);st[ns++]=j;}}
 for(int k=0;k<ns;k++){int i=st[k];if(fix[i])continue;int x=i%N,y=i/N;float b=0;int r=i;for(int d=0;d<8;d++){int X=x+OX[d],Y=y+OY[d];if(X<0||Y<0||X>=N||Y>=N)continue;int j=Y*N+X;float L=(d&1)?1.41421f*DX:DX,s=(h[i]-h[j])/L*(.85f+.3f*rnd());if(s>b){b=s;r=j;rl[i]=L;}}rec[i]=r;}}
static int cmp(const void*a,const void*b){float x=h[*(int*)a],y=h[*(int*)b];return x<y?-1:x>y;}
int main(int c,char**v){FILE*f=fopen("in.f32","rb");fread(in,4,M*2,f);fclose(f);int it=atoi(v[1]);float K=atof(v[2]),up=atof(v[3]),kd=atof(v[4]),mm=atof(v[5]);
 for(int i=0;i<M;i++){int x=i%N,y=i/N;h0[i]=in[i*2];U[i]=in[i*2+1];fix[i]=(U[i]<=1e-4f)||x==0||y==0||x==N-1||y==N-1;h[i]=h0[i]<-1e5?20:h0[i];if(!fix[i])h[i]+=rnd()*3;if(x==0||y==0||x==N-1||y==N-1)h[i]=120;tal[i]=0;}
 for(int t=0;t<it;t++){flood();/* st is in order of rising height already */for(int i=0;i<M;i++)A[i]=DX*DX;for(int k=ns-1;k>=0;k--){int i=st[k];if(rec[i]!=i)A[rec[i]]+=A[i];}
  float dt=1;for(int k=0;k<ns;k++){int i=st[k];if(fix[i])continue;float F=K*powf(A[i],mm)*dt/rl[i];if(rec[i]!=i)h[i]=(h[i]+U[i]*up*dt+F*h[rec[i]])/(1+F);}
  /* creep and falling rock */static float g[M];memcpy(g,h,sizeof h);for(int y=1;y<N-1;y++)for(int x=1;x<N-1;x++){int i=y*N+x;if(fix[i])continue;float s=0;for(int d=0;d<8;d++){int j=(y+OY[d])*N+x+OX[d];float L=(d&1)?1.41421f*DX:DX,w=(d&1)?.35f:.5f,q=(g[j]-g[i])/L;float lim=1.15f;s+=w*(kd*q*DX+(fabsf(q)>lim?(q-copysignf(lim,q))*L*.32f:0));}h[i]+=s*.5f;}
  if(t%50==49){float mx=0;for(int i=0;i<M;i++)if(h[i]>mx)mx=h[i];fprintf(stderr,"%d max %.0f\n",t+1,mx);}}
 for(int y=0;y<N;y++)for(int x=0;x<N;x++){int i=y*N+x;float X=-3072+x*DX,Z=-3072+y*DX,m=fmaxf(fabsf(X),fabsf(Z));if(m<=1024)continue;float t=(m-1024)/180;t=t<0?0:t>1?1:t;t=t*t*(3-2*t);float a=110+(h[i]-110)*(h[i]>110?.66f:1),b=h0[i]>-1e5?h0[i]:h[i];h[i]=b+(a-b)*t;}
 f=fopen("out.f32","wb");fwrite(h,4,M,f);fclose(f);int hi[8]={0};int n=0;for(int y=1;y<N-1;y++)for(int x=1;x<N-1;x++){int i=y*N+x;if(fix[i])continue;float s=atanf(hypotf(h[i+1]-h[i-1],h[i+N]-h[i-N])/(2*DX))*57.3f;hi[(int)(s/10)]++;n++;}for(int k=0;k<8;k++)printf("%d0:%.1f%% ",k,100.*hi[k]/n);puts("");}
