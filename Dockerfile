FROM node:20-alpine

WORKDIR /app

# Instala Tesseract OCR local (Português + Inglês) para leitura ultraleve de prints em CPU
RUN apk add --no-cache tesseract-ocr tesseract-ocr-data-por tesseract-ocr-data-eng

# Copia manifestos de dependência
COPY package*.json ./

# Instala apenas dependências de produção
RUN npm ci --only=production

# Copia código da aplicação
COPY src/ ./src/
COPY static/ ./static/
COPY scripts/ ./scripts/

# Cria pasta de dados para volume
RUN mkdir -p /app/data

EXPOSE 8000

ENV PORT=8000 \
    NODE_ENV=production \
    OLLAMA_EMBED_MODEL=bge-m3 \
    OCR_ENABLED=true

CMD ["node", "src/server.js"]
