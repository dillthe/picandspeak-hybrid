package com.github.picandspeak.service.mapper;

import com.github.picandspeak.repository.entity.ConversationContext;
import com.github.picandspeak.repository.entity.ExchangeEntity;
import com.github.picandspeak.web.DTO.ConversationContextDTO;
import com.github.picandspeak.web.DTO.ConversationContextSummaryDTO;
import com.github.picandspeak.web.DTO.ExchangeDTO;
import org.mapstruct.*;
import org.mapstruct.factory.Mappers;

import java.util.Collections;
import java.util.List;


@Mapper
public interface ConversationContextMapper {
    ConversationContextMapper INSTANCE = Mappers.getMapper(ConversationContextMapper.class);


    ConversationContextDTO ConversationContextEntityToDTO(ConversationContext conversationContext);

    @Mapping(target = "lastExchange", source = "history", qualifiedByName = "mapLastExchangeAsList")
    ConversationContextSummaryDTO ToSummaryDTO(ConversationContext conversationContext);

    ExchangeEntity exchangeDTOtoEntity(ExchangeDTO dto);

    ExchangeDTO exchangeEntityToDTO(ExchangeEntity entity);

    // 3. 커스텀 로직 구현: 리스트를 받아서 마지막 요소만 포함된 리스트로 반환
    @Named("mapLastExchangeAsList")
    default List<ExchangeDTO> mapLastExchangeAsList(List<ExchangeEntity> history) {
        if (history == null || history.isEmpty()) {
            return Collections.emptyList();
        }

        ExchangeEntity lastEntity = history.get(history.size() - 1);
        ExchangeDTO lastDTO = exchangeEntityToDTO(lastEntity);

        // 단일 요소를 DTO로 변환 후 리스트에 담아 리턴
        return Collections.singletonList(lastDTO);
    }

 }
