package com.github.picandspeak.service.mapper;

import com.github.picandspeak.repository.entity.ExchangeEntity;
import com.github.picandspeak.web.DTO.ExchangeDTO;
import org.mapstruct.Mapper;
import org.mapstruct.factory.Mappers;


@Mapper
public interface ExchangeMapper {
    ExchangeMapper INSTANCE = Mappers.getMapper(ExchangeMapper.class);

    ExchangeEntity exchangeDTOtoEntity(ExchangeDTO exchangeDTO);

    ExchangeDTO ExchangeEntityToDTO(ExchangeEntity exchangeEntity);
}
