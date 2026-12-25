FROM node:22-alpine
WORKDIR /app
COPY servidor.js ./
COPY jogo ./jogo
COPY publico ./publico
ENV NODE_ENV=production PORTA=8200 DADOS=/dados USUARIO=1000
EXPOSE 8200
HEALTHCHECK --interval=30s --timeout=4s --start-period=5s CMD wget -qO- http://127.0.0.1:8200/api/saude || exit 1
CMD ["node", "servidor.js"]
