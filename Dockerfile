FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci

# Copy the entire project
COPY . .

RUN npm run gen && npm run build

RUN sed -i 's/\r$//' entrypoint.sh && chmod +x entrypoint.sh

CMD ["./entrypoint.sh"]
